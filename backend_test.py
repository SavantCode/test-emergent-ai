#!/usr/bin/env python3
"""
FarmConnect Backend API Testing Suite
Tests all backend APIs including authentication, land plots, contracts, and file uploads
"""

import requests
import json
import os
import tempfile
from datetime import datetime
import uuid

# Get backend URL from environment
BACKEND_URL = "https://farmconnect-45.preview.emergentagent.com/api"

class FarmConnectTester:
    def __init__(self):
        self.base_url = BACKEND_URL
        self.farmer_token = None
        self.buyer_token = None
        self.farmer_user = None
        self.buyer_user = None
        self.land_plot_id = None
        self.contract_id = None
        self.test_results = []
        
    def log_result(self, test_name, success, message="", response_data=None):
        """Log test results"""
        status = "✅ PASS" if success else "❌ FAIL"
        print(f"{status} {test_name}: {message}")
        self.test_results.append({
            "test": test_name,
            "success": success,
            "message": message,
            "response_data": response_data
        })
        
    def test_user_registration(self):
        """Test user registration for both farmer and buyer"""
        print("\n=== Testing User Registration ===")
        
        # Test farmer registration
        farmer_data = {
            "email": f"farmer_{uuid.uuid4().hex[:8]}@farmconnect.com",
            "password": "SecureFarmer123!",
            "name": "Rajesh Kumar",
            "phone": "+91-9876543210",
            "role": "farmer"
        }
        
        try:
            response = requests.post(f"{self.base_url}/auth/register", json=farmer_data)
            if response.status_code == 200:
                data = response.json()
                self.farmer_token = data.get("token")
                self.farmer_user = data.get("user")
                self.log_result("Farmer Registration", True, f"Farmer registered successfully with ID: {self.farmer_user.get('id')}")
            else:
                self.log_result("Farmer Registration", False, f"Status: {response.status_code}, Response: {response.text}")
        except Exception as e:
            self.log_result("Farmer Registration", False, f"Exception: {str(e)}")
            
        # Test buyer registration
        buyer_data = {
            "email": f"buyer_{uuid.uuid4().hex[:8]}@agriindustry.com",
            "password": "SecureBuyer123!",
            "name": "Priya Agro Industries",
            "phone": "+91-9876543211",
            "role": "buyer"
        }
        
        try:
            response = requests.post(f"{self.base_url}/auth/register", json=buyer_data)
            if response.status_code == 200:
                data = response.json()
                self.buyer_token = data.get("token")
                self.buyer_user = data.get("user")
                self.log_result("Buyer Registration", True, f"Buyer registered successfully with ID: {self.buyer_user.get('id')}")
            else:
                self.log_result("Buyer Registration", False, f"Status: {response.status_code}, Response: {response.text}")
        except Exception as e:
            self.log_result("Buyer Registration", False, f"Exception: {str(e)}")
            
        # Test duplicate email registration
        try:
            response = requests.post(f"{self.base_url}/auth/register", json=farmer_data)
            if response.status_code == 400:
                self.log_result("Duplicate Email Validation", True, "Correctly rejected duplicate email")
            else:
                self.log_result("Duplicate Email Validation", False, f"Should have rejected duplicate email, got status: {response.status_code}")
        except Exception as e:
            self.log_result("Duplicate Email Validation", False, f"Exception: {str(e)}")
    
    def test_user_login(self):
        """Test user login functionality"""
        print("\n=== Testing User Login ===")
        
        if not self.farmer_user or not self.buyer_user:
            self.log_result("Login Test Setup", False, "Registration must succeed before testing login")
            return
            
        # Test farmer login
        farmer_login = {
            "email": self.farmer_user["email"],
            "password": "SecureFarmer123!"
        }
        
        try:
            response = requests.post(f"{self.base_url}/auth/login", json=farmer_login)
            if response.status_code == 200:
                data = response.json()
                token = data.get("token")
                user = data.get("user")
                if token and user and user["role"] == "farmer":
                    self.log_result("Farmer Login", True, f"Farmer login successful, role: {user['role']}")
                else:
                    self.log_result("Farmer Login", False, "Missing token or user data in response")
            else:
                self.log_result("Farmer Login", False, f"Status: {response.status_code}, Response: {response.text}")
        except Exception as e:
            self.log_result("Farmer Login", False, f"Exception: {str(e)}")
            
        # Test buyer login
        buyer_login = {
            "email": self.buyer_user["email"],
            "password": "SecureBuyer123!"
        }
        
        try:
            response = requests.post(f"{self.base_url}/auth/login", json=buyer_login)
            if response.status_code == 200:
                data = response.json()
                token = data.get("token")
                user = data.get("user")
                if token and user and user["role"] == "buyer":
                    self.log_result("Buyer Login", True, f"Buyer login successful, role: {user['role']}")
                else:
                    self.log_result("Buyer Login", False, "Missing token or user data in response")
            else:
                self.log_result("Buyer Login", False, f"Status: {response.status_code}, Response: {response.text}")
        except Exception as e:
            self.log_result("Buyer Login", False, f"Exception: {str(e)}")
            
        # Test invalid credentials
        invalid_login = {
            "email": self.farmer_user["email"],
            "password": "WrongPassword"
        }
        
        try:
            response = requests.post(f"{self.base_url}/auth/login", json=invalid_login)
            if response.status_code == 401:
                self.log_result("Invalid Credentials", True, "Correctly rejected invalid credentials")
            else:
                self.log_result("Invalid Credentials", False, f"Should have rejected invalid credentials, got status: {response.status_code}")
        except Exception as e:
            self.log_result("Invalid Credentials", False, f"Exception: {str(e)}")
    
    def test_token_validation(self):
        """Test JWT token validation"""
        print("\n=== Testing Token Validation ===")
        
        if not self.farmer_token:
            self.log_result("Token Validation Setup", False, "Need valid farmer token for testing")
            return
            
        # Test valid token
        headers = {"Authorization": f"Bearer {self.farmer_token}"}
        try:
            response = requests.get(f"{self.base_url}/auth/me", headers=headers)
            if response.status_code == 200:
                data = response.json()
                if data.get("id") == self.farmer_user["id"]:
                    self.log_result("Valid Token", True, f"Token validation successful for user: {data.get('name')}")
                else:
                    self.log_result("Valid Token", False, "Token returned wrong user data")
            else:
                self.log_result("Valid Token", False, f"Status: {response.status_code}, Response: {response.text}")
        except Exception as e:
            self.log_result("Valid Token", False, f"Exception: {str(e)}")
            
        # Test invalid token
        invalid_headers = {"Authorization": "Bearer invalid_token_here"}
        try:
            response = requests.get(f"{self.base_url}/auth/me", headers=invalid_headers)
            if response.status_code == 401:
                self.log_result("Invalid Token", True, "Correctly rejected invalid token")
            else:
                self.log_result("Invalid Token", False, f"Should have rejected invalid token, got status: {response.status_code}")
        except Exception as e:
            self.log_result("Invalid Token", False, f"Exception: {str(e)}")
            
        # Test missing token
        try:
            response = requests.get(f"{self.base_url}/auth/me")
            if response.status_code == 403:
                self.log_result("Missing Token", True, "Correctly rejected missing token")
            else:
                self.log_result("Missing Token", False, f"Should have rejected missing token, got status: {response.status_code}")
        except Exception as e:
            self.log_result("Missing Token", False, f"Exception: {str(e)}")
    
    def test_land_plot_management(self):
        """Test land plot CRUD operations"""
        print("\n=== Testing Land Plot Management ===")
        
        if not self.farmer_token:
            self.log_result("Land Plot Test Setup", False, "Need valid farmer token for testing")
            return
            
        farmer_headers = {"Authorization": f"Bearer {self.farmer_token}"}
        
        # Test create land plot (farmer only)
        land_plot_data = {
            "name": "Rajesh's Rice Field",
            "area_acres": 5.5,
            "coordinates": [[28.6139, 77.2090], [28.6140, 77.2091], [28.6141, 77.2090], [28.6140, 77.2089]],
            "soil_type": "Alluvial",
            "irrigation_type": "Canal",
            "previous_crops": ["Rice", "Wheat"]
        }
        
        try:
            response = requests.post(f"{self.base_url}/land-plots", json=land_plot_data, headers=farmer_headers)
            if response.status_code == 200:
                data = response.json()
                self.land_plot_id = data.get("id")
                self.log_result("Create Land Plot", True, f"Land plot created successfully with ID: {self.land_plot_id}")
            else:
                self.log_result("Create Land Plot", False, f"Status: {response.status_code}, Response: {response.text}")
        except Exception as e:
            self.log_result("Create Land Plot", False, f"Exception: {str(e)}")
            
        # Test buyer cannot create land plot
        if self.buyer_token:
            buyer_headers = {"Authorization": f"Bearer {self.buyer_token}"}
            try:
                response = requests.post(f"{self.base_url}/land-plots", json=land_plot_data, headers=buyer_headers)
                if response.status_code == 403:
                    self.log_result("Buyer Land Plot Restriction", True, "Correctly prevented buyer from creating land plot")
                else:
                    self.log_result("Buyer Land Plot Restriction", False, f"Should have prevented buyer, got status: {response.status_code}")
            except Exception as e:
                self.log_result("Buyer Land Plot Restriction", False, f"Exception: {str(e)}")
        
        # Test get land plots (farmer sees own, buyer sees all)
        try:
            response = requests.get(f"{self.base_url}/land-plots", headers=farmer_headers)
            if response.status_code == 200:
                data = response.json()
                if isinstance(data, list) and len(data) > 0:
                    self.log_result("Get Land Plots (Farmer)", True, f"Farmer retrieved {len(data)} land plots")
                else:
                    self.log_result("Get Land Plots (Farmer)", False, "No land plots returned for farmer")
            else:
                self.log_result("Get Land Plots (Farmer)", False, f"Status: {response.status_code}, Response: {response.text}")
        except Exception as e:
            self.log_result("Get Land Plots (Farmer)", False, f"Exception: {str(e)}")
            
        # Test get specific land plot
        if self.land_plot_id:
            try:
                response = requests.get(f"{self.base_url}/land-plots/{self.land_plot_id}", headers=farmer_headers)
                if response.status_code == 200:
                    data = response.json()
                    if data.get("id") == self.land_plot_id:
                        self.log_result("Get Specific Land Plot", True, f"Retrieved land plot: {data.get('name')}")
                    else:
                        self.log_result("Get Specific Land Plot", False, "Wrong land plot returned")
                else:
                    self.log_result("Get Specific Land Plot", False, f"Status: {response.status_code}, Response: {response.text}")
            except Exception as e:
                self.log_result("Get Specific Land Plot", False, f"Exception: {str(e)}")
    
    def test_contract_management(self):
        """Test contract CRUD operations"""
        print("\n=== Testing Contract Management ===")
        
        if not self.buyer_token or not self.land_plot_id:
            self.log_result("Contract Test Setup", False, "Need valid buyer token and land plot ID for testing")
            return
            
        buyer_headers = {"Authorization": f"Bearer {self.buyer_token}"}
        
        # Test create contract (buyer only)
        contract_data = {
            "farmer_id": self.farmer_user["id"],
            "land_plot_id": self.land_plot_id,
            "crop_id": "crop1",  # Rice from the crops API
            "quantity_required": 10.0,
            "price_per_unit": 25.50,
            "contract_start_date": "2024-06-01",
            "contract_end_date": "2024-10-31",
            "quality_parameters": {
                "moisture_content": "14%",
                "broken_grains": "5%",
                "foreign_matter": "1%"
            },
            "payment_terms": "50% advance, 50% on delivery"
        }
        
        try:
            response = requests.post(f"{self.base_url}/contracts", json=contract_data, headers=buyer_headers)
            if response.status_code == 200:
                data = response.json()
                self.contract_id = data.get("id")
                self.log_result("Create Contract", True, f"Contract created successfully with ID: {self.contract_id}")
            else:
                self.log_result("Create Contract", False, f"Status: {response.status_code}, Response: {response.text}")
        except Exception as e:
            self.log_result("Create Contract", False, f"Exception: {str(e)}")
            
        # Test farmer cannot create contract
        if self.farmer_token:
            farmer_headers = {"Authorization": f"Bearer {self.farmer_token}"}
            try:
                response = requests.post(f"{self.base_url}/contracts", json=contract_data, headers=farmer_headers)
                if response.status_code == 403:
                    self.log_result("Farmer Contract Restriction", True, "Correctly prevented farmer from creating contract")
                else:
                    self.log_result("Farmer Contract Restriction", False, f"Should have prevented farmer, got status: {response.status_code}")
            except Exception as e:
                self.log_result("Farmer Contract Restriction", False, f"Exception: {str(e)}")
        
        # Test get contracts
        try:
            response = requests.get(f"{self.base_url}/contracts", headers=buyer_headers)
            if response.status_code == 200:
                data = response.json()
                if isinstance(data, list):
                    self.log_result("Get Contracts (Buyer)", True, f"Buyer retrieved {len(data)} contracts")
                else:
                    self.log_result("Get Contracts (Buyer)", False, "Invalid response format for contracts")
            else:
                self.log_result("Get Contracts (Buyer)", False, f"Status: {response.status_code}, Response: {response.text}")
        except Exception as e:
            self.log_result("Get Contracts (Buyer)", False, f"Exception: {str(e)}")
            
        # Test update contract status
        if self.contract_id and self.farmer_token:
            farmer_headers = {"Authorization": f"Bearer {self.farmer_token}"}
            try:
                response = requests.put(
                    f"{self.base_url}/contracts/{self.contract_id}/status",
                    data={"status": "accepted"},
                    headers=farmer_headers
                )
                if response.status_code == 200:
                    self.log_result("Update Contract Status", True, "Contract status updated successfully")
                else:
                    self.log_result("Update Contract Status", False, f"Status: {response.status_code}, Response: {response.text}")
            except Exception as e:
                self.log_result("Update Contract Status", False, f"Exception: {str(e)}")
    
    def test_file_upload(self):
        """Test file upload functionality"""
        print("\n=== Testing File Upload ===")
        
        if not self.farmer_token:
            self.log_result("File Upload Test Setup", False, "Need valid farmer token for testing")
            return
            
        farmer_headers = {"Authorization": f"Bearer {self.farmer_token}"}
        
        # Create a temporary test file
        try:
            with tempfile.NamedTemporaryFile(mode='w', suffix='.txt', delete=False) as temp_file:
                temp_file.write("This is a test document for land plot verification.")
                temp_file_path = temp_file.name
            
            # Test file upload
            with open(temp_file_path, 'rb') as file:
                files = {'file': ('test_document.txt', file, 'text/plain')}
                response = requests.post(f"{self.base_url}/upload", files=files, headers=farmer_headers)
                
                if response.status_code == 200:
                    data = response.json()
                    file_url = data.get("file_url")
                    if file_url and file_url.startswith("/uploads/"):
                        self.log_result("File Upload", True, f"File uploaded successfully: {file_url}")
                    else:
                        self.log_result("File Upload", False, "Invalid file URL in response")
                else:
                    self.log_result("File Upload", False, f"Status: {response.status_code}, Response: {response.text}")
            
            # Clean up temp file
            os.unlink(temp_file_path)
            
        except Exception as e:
            self.log_result("File Upload", False, f"Exception: {str(e)}")
            
        # Test upload without authentication
        try:
            with tempfile.NamedTemporaryFile(mode='w', suffix='.txt', delete=False) as temp_file:
                temp_file.write("Unauthorized upload test")
                temp_file_path = temp_file.name
            
            with open(temp_file_path, 'rb') as file:
                files = {'file': ('unauthorized.txt', file, 'text/plain')}
                response = requests.post(f"{self.base_url}/upload", files=files)
                
                if response.status_code == 403:
                    self.log_result("Unauthorized Upload", True, "Correctly rejected unauthorized upload")
                else:
                    self.log_result("Unauthorized Upload", False, f"Should have rejected unauthorized upload, got status: {response.status_code}")
            
            os.unlink(temp_file_path)
            
        except Exception as e:
            self.log_result("Unauthorized Upload", False, f"Exception: {str(e)}")
    
    def test_crop_catalog(self):
        """Test crop catalog API"""
        print("\n=== Testing Crop Catalog ===")
        
        try:
            response = requests.get(f"{self.base_url}/crops")
            if response.status_code == 200:
                data = response.json()
                if isinstance(data, list) and len(data) > 0:
                    crop_names = [crop.get("name") for crop in data]
                    self.log_result("Get Crops", True, f"Retrieved {len(data)} crops: {', '.join(crop_names)}")
                else:
                    self.log_result("Get Crops", False, "No crops returned or invalid format")
            else:
                self.log_result("Get Crops", False, f"Status: {response.status_code}, Response: {response.text}")
        except Exception as e:
            self.log_result("Get Crops", False, f"Exception: {str(e)}")
    
    def test_farmer_directory(self):
        """Test farmer directory API (buyer only)"""
        print("\n=== Testing Farmer Directory ===")
        
        if not self.buyer_token:
            self.log_result("Farmer Directory Test Setup", False, "Need valid buyer token for testing")
            return
            
        buyer_headers = {"Authorization": f"Bearer {self.buyer_token}"}
        
        # Test buyer can access farmer directory
        try:
            response = requests.get(f"{self.base_url}/farmers", headers=buyer_headers)
            if response.status_code == 200:
                data = response.json()
                if isinstance(data, list):
                    self.log_result("Get Farmers (Buyer)", True, f"Buyer retrieved {len(data)} farmers")
                else:
                    self.log_result("Get Farmers (Buyer)", False, "Invalid response format for farmers")
            else:
                self.log_result("Get Farmers (Buyer)", False, f"Status: {response.status_code}, Response: {response.text}")
        except Exception as e:
            self.log_result("Get Farmers (Buyer)", False, f"Exception: {str(e)}")
            
        # Test farmer cannot access farmer directory
        if self.farmer_token:
            farmer_headers = {"Authorization": f"Bearer {self.farmer_token}"}
            try:
                response = requests.get(f"{self.base_url}/farmers", headers=farmer_headers)
                if response.status_code == 403:
                    self.log_result("Farmer Directory Restriction", True, "Correctly prevented farmer from accessing directory")
                else:
                    self.log_result("Farmer Directory Restriction", False, f"Should have prevented farmer, got status: {response.status_code}")
            except Exception as e:
                self.log_result("Farmer Directory Restriction", False, f"Exception: {str(e)}")
    
    def run_all_tests(self):
        """Run all backend tests"""
        print(f"🚀 Starting FarmConnect Backend API Tests")
        print(f"Backend URL: {self.base_url}")
        print("=" * 60)
        
        # Run tests in order
        self.test_user_registration()
        self.test_user_login()
        self.test_token_validation()
        self.test_land_plot_management()
        self.test_contract_management()
        self.test_file_upload()
        self.test_crop_catalog()
        self.test_farmer_directory()
        
        # Summary
        print("\n" + "=" * 60)
        print("🏁 TEST SUMMARY")
        print("=" * 60)
        
        passed = sum(1 for result in self.test_results if result["success"])
        failed = len(self.test_results) - passed
        
        print(f"Total Tests: {len(self.test_results)}")
        print(f"✅ Passed: {passed}")
        print(f"❌ Failed: {failed}")
        
        if failed > 0:
            print("\n🔍 FAILED TESTS:")
            for result in self.test_results:
                if not result["success"]:
                    print(f"  ❌ {result['test']}: {result['message']}")
        
        print("\n" + "=" * 60)
        return failed == 0

if __name__ == "__main__":
    tester = FarmConnectTester()
    success = tester.run_all_tests()
    exit(0 if success else 1)