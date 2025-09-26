from fastapi import FastAPI, HTTPException, Depends, UploadFile, File, Form, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from pydantic import BaseModel, Field
from typing import Optional, List, Dict, Any
import os
import uuid
import jwt
import bcrypt
from datetime import datetime, timedelta, timezone
import motor.motor_asyncio
from bson import ObjectId
import json
import shutil
from pathlib import Path

# Load environment variables
from dotenv import load_dotenv
load_dotenv()

app = FastAPI(title="FarmConnect API")

# CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# MongoDB connection
MONGO_URL = os.getenv("MONGO_URL", "mongodb://localhost:27017/farmconnect")
client = motor.motor_asyncio.AsyncIOMotorClient(MONGO_URL)
db = client.farmconnect

# JWT settings
JWT_SECRET = "farmconnect-secret-key-2024"
JWT_ALGORITHM = "HS256"
security = HTTPBearer()

# Create uploads directory
UPLOAD_DIR = Path("/app/uploads")
UPLOAD_DIR.mkdir(exist_ok=True)

# Serve static files
app.mount("/uploads", StaticFiles(directory=str(UPLOAD_DIR)), name="uploads")

# Pydantic models
class User(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    email: str
    name: str
    phone: str
    role: str  # "farmer" or "buyer"
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class UserCreate(BaseModel):
    email: str
    password: str
    name: str
    phone: str
    role: str

class UserLogin(BaseModel):
    email: str
    password: str

class LandPlot(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    farmer_id: str
    name: str
    area_acres: float
    coordinates: List[List[float]]  # [[lat, lng], [lat, lng], ...]
    soil_type: str
    irrigation_type: str
    previous_crops: List[str] = []
    documents: List[str] = []  # file URLs
    images: List[str] = []  # image URLs
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class LandPlotCreate(BaseModel):
    name: str
    area_acres: float
    coordinates: List[List[float]]
    soil_type: str
    irrigation_type: str
    previous_crops: List[str] = []

class Crop(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    name: str
    category: str
    growing_season: str
    duration_days: int
    expected_yield_per_acre: float
    input_requirements: Dict[str, Any]

class Contract(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    buyer_id: str
    farmer_id: str
    land_plot_id: str
    crop_id: str
    quantity_required: float  # in tons
    price_per_unit: float  # INR per kg
    contract_start_date: str
    contract_end_date: str
    quality_parameters: Dict[str, Any]
    payment_terms: str
    status: str = "pending"  # pending, accepted, rejected, completed
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class ContractCreate(BaseModel):
    farmer_id: str
    land_plot_id: str
    crop_id: str
    quantity_required: float
    price_per_unit: float
    contract_start_date: str
    contract_end_date: str
    quality_parameters: Dict[str, Any]
    payment_terms: str

# Helper functions
def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode('utf-8'), bcrypt.gensalt()).decode('utf-8')

def verify_password(password: str, hashed: str) -> bool:
    return bcrypt.checkpw(password.encode('utf-8'), hashed.encode('utf-8'))

def create_access_token(user_id: str, role: str) -> str:
    payload = {
        "user_id": user_id,
        "role": role,
        "exp": datetime.utcnow() + timedelta(days=7)
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)

async def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)):
    try:
        payload = jwt.decode(credentials.credentials, JWT_SECRET, algorithms=[JWT_ALGORITHM])
        user_id = payload.get("user_id")
        role = payload.get("role")
        if user_id is None:
            raise HTTPException(status_code=401, detail="Invalid token")
        return {"user_id": user_id, "role": role}
    except jwt.PyJWTError:
        raise HTTPException(status_code=401, detail="Invalid token")

def prepare_for_mongo(data: dict) -> dict:
    """Convert datetime objects to ISO strings for MongoDB storage"""
    if isinstance(data.get('created_at'), datetime):
        data['created_at'] = data['created_at'].isoformat()
    return data

def parse_from_mongo(item: dict) -> dict:
    """Parse datetime strings back from MongoDB"""
    if isinstance(item.get('created_at'), str):
        try:
            item['created_at'] = datetime.fromisoformat(item['created_at'])
        except:
            item['created_at'] = datetime.now(timezone.utc)
    return item

# Routes
@app.post("/api/auth/register")
async def register(user_data: UserCreate):
    # Check if user exists
    existing_user = await db.users.find_one({"email": user_data.email})
    if existing_user:
        raise HTTPException(status_code=400, detail="Email already registered")
    
    # Create user
    hashed_password = hash_password(user_data.password)
    user = User(
        email=user_data.email,
        name=user_data.name,
        phone=user_data.phone,
        role=user_data.role
    )
    
    user_dict = user.dict()
    user_dict['password'] = hashed_password
    user_dict = prepare_for_mongo(user_dict)
    
    await db.users.insert_one(user_dict)
    
    token = create_access_token(user.id, user.role)
    return {"token": token, "user": user}

@app.post("/api/auth/login")
async def login(login_data: UserLogin):
    user = await db.users.find_one({"email": login_data.email})
    if not user or not verify_password(login_data.password, user["password"]):
        raise HTTPException(status_code=401, detail="Invalid credentials")
    
    user = parse_from_mongo(user)
    token = create_access_token(user["id"], user["role"])
    
    user_response = User(**{k: v for k, v in user.items() if k != "password"})
    return {"token": token, "user": user_response}

@app.get("/api/auth/me")
async def get_me(current_user: dict = Depends(get_current_user)):
    user = await db.users.find_one({"id": current_user["user_id"]})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    user = parse_from_mongo(user)
    return User(**{k: v for k, v in user.items() if k != "password"})

@app.post("/api/upload")
async def upload_file(file: UploadFile = File(...), current_user: dict = Depends(get_current_user)):
    if not file.filename:
        raise HTTPException(status_code=400, detail="No file provided")
    
    # Generate unique filename
    file_extension = Path(file.filename).suffix
    unique_filename = f"{uuid.uuid4()}{file_extension}"
    file_path = UPLOAD_DIR / unique_filename
    
    # Save file
    with open(file_path, "wb") as buffer:
        shutil.copyfileobj(file.file, buffer)
    
    file_url = f"/uploads/{unique_filename}"
    return {"file_url": file_url, "filename": unique_filename}

@app.post("/api/land-plots", response_model=LandPlot)
async def create_land_plot(
    land_data: LandPlotCreate,
    current_user: dict = Depends(get_current_user)
):
    if current_user["role"] != "farmer":
        raise HTTPException(status_code=403, detail="Only farmers can create land plots")
    
    land_plot = LandPlot(
        farmer_id=current_user["user_id"],
        **land_data.dict()
    )
    
    land_dict = prepare_for_mongo(land_plot.dict())
    await db.land_plots.insert_one(land_dict)
    
    return land_plot

@app.get("/api/land-plots", response_model=List[LandPlot])
async def get_land_plots(current_user: dict = Depends(get_current_user)):
    if current_user["role"] == "farmer":
        cursor = db.land_plots.find({"farmer_id": current_user["user_id"]})
    else:  # buyer can see all land plots
        cursor = db.land_plots.find({})
    
    land_plots = []
    async for plot in cursor:
        plot = parse_from_mongo(plot)
        land_plots.append(LandPlot(**plot))
    
    return land_plots

@app.get("/api/land-plots/{plot_id}", response_model=LandPlot)
async def get_land_plot(plot_id: str, current_user: dict = Depends(get_current_user)):
    plot = await db.land_plots.find_one({"id": plot_id})
    if not plot:
        raise HTTPException(status_code=404, detail="Land plot not found")
    
    plot = parse_from_mongo(plot)
    return LandPlot(**plot)

@app.get("/api/crops", response_model=List[Crop])
async def get_crops():
    # Sample crop data - in real app this would be in database
    crops = [
        Crop(
            id="crop1",
            name="Rice",
            category="Cereal",
            growing_season="Kharif",
            duration_days=120,
            expected_yield_per_acre=2.5,
            input_requirements={"seeds_kg": 25, "fertilizer_kg": 150, "water_liters": 5000}
        ),
        Crop(
            id="crop2",
            name="Wheat",
            category="Cereal", 
            growing_season="Rabi",
            duration_days=150,
            expected_yield_per_acre=3.0,
            input_requirements={"seeds_kg": 40, "fertilizer_kg": 200, "water_liters": 3000}
        ),
        Crop(
            id="crop3",
            name="Cotton",
            category="Cash Crop",
            growing_season="Kharif",
            duration_days=180,
            expected_yield_per_acre=1.8,
            input_requirements={"seeds_kg": 15, "fertilizer_kg": 180, "water_liters": 4000}
        ),
        Crop(
            id="crop4", 
            name="Sugarcane",
            category="Cash Crop",
            growing_season="Year Round",
            duration_days=365,
            expected_yield_per_acre=50.0,
            input_requirements={"seeds_kg": 3000, "fertilizer_kg": 400, "water_liters": 8000}
        )
    ]
    return crops

@app.post("/api/contracts", response_model=Contract)
async def create_contract(
    contract_data: ContractCreate,
    current_user: dict = Depends(get_current_user)
):
    if current_user["role"] != "buyer":
        raise HTTPException(status_code=403, detail="Only buyers can create contracts")
    
    # Verify land plot exists
    land_plot = await db.land_plots.find_one({"id": contract_data.land_plot_id})
    if not land_plot:
        raise HTTPException(status_code=404, detail="Land plot not found")
    
    contract = Contract(
        buyer_id=current_user["user_id"],
        **contract_data.dict()
    )
    
    contract_dict = prepare_for_mongo(contract.dict())
    await db.contracts.insert_one(contract_dict)
    
    return contract

@app.get("/api/contracts", response_model=List[Contract])
async def get_contracts(current_user: dict = Depends(get_current_user)):
    if current_user["role"] == "farmer":
        cursor = db.contracts.find({"farmer_id": current_user["user_id"]})
    else:  # buyer
        cursor = db.contracts.find({"buyer_id": current_user["user_id"]})
    
    contracts = []
    async for contract in cursor:
        contract = parse_from_mongo(contract)
        contracts.append(Contract(**contract))
    
    return contracts

@app.put("/api/contracts/{contract_id}/status")
async def update_contract_status(
    contract_id: str,
    status: str = Form(...),
    current_user: dict = Depends(get_current_user)
):
    contract = await db.contracts.find_one({"id": contract_id})
    if not contract:
        raise HTTPException(status_code=404, detail="Contract not found")
    
    # Farmers can accept/reject, buyers can complete
    if current_user["role"] == "farmer" and contract["farmer_id"] != current_user["user_id"]:
        raise HTTPException(status_code=403, detail="Not authorized")
    elif current_user["role"] == "buyer" and contract["buyer_id"] != current_user["user_id"]:
        raise HTTPException(status_code=403, detail="Not authorized")
    
    await db.contracts.update_one(
        {"id": contract_id},
        {"$set": {"status": status}}
    )
    
    return {"message": "Contract status updated", "status": status}

@app.get("/api/farmers", response_model=List[User])
async def get_farmers(current_user: dict = Depends(get_current_user)):
    if current_user["role"] != "buyer":
        raise HTTPException(status_code=403, detail="Only buyers can view farmers")
    
    cursor = db.users.find({"role": "farmer"})
    farmers = []
    async for farmer in cursor:
        farmer = parse_from_mongo(farmer)
        farmers.append(User(**{k: v for k, v in farmer.items() if k != "password"}))
    
    return farmers

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8001)