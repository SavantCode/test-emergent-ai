import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { MapContainer, TileLayer, Marker, Popup, Polygon } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import L from 'leaflet';
import './App.css';

// Fix for default markers in react-leaflet
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
});

const API_BASE_URL = process.env.REACT_APP_BACKEND_URL || 'http://localhost:8001';

const api = axios.create({
  baseURL: API_BASE_URL,
});

// Add auth token to requests
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

function App() {
  const [user, setUser] = useState(null);
  const [currentView, setCurrentView] = useState('auth');
  const [loading, setLoading] = useState(true);
  const [authMode, setAuthMode] = useState('login');
  const [formData, setFormData] = useState({});
  const [landPlots, setLandPlots] = useState([]);
  const [crops, setCrops] = useState([]);
  const [contracts, setContracts] = useState([]);
  const [farmers, setFarmers] = useState([]);

  useEffect(() => {
    checkAuth();
    fetchCrops();
  }, []);

  const checkAuth = async () => {
    const token = localStorage.getItem('token');
    if (token) {
      try {
        const response = await api.get('/api/auth/me');
        setUser(response.data);
        setCurrentView('dashboard');
      } catch (error) {
        localStorage.removeItem('token');
      }
    }
    setLoading(false);
  };

  const fetchCrops = async () => {
    try {
      const response = await api.get('/api/crops');
      setCrops(response.data);
    } catch (error) {
      console.error('Error fetching crops:', error);
    }
  };

  const fetchLandPlots = async () => {
    try {
      const response = await api.get('/api/land-plots');
      setLandPlots(response.data);
    } catch (error) {
      console.error('Error fetching land plots:', error);
    }
  };

  const fetchContracts = async () => {
    try {
      const response = await api.get('/api/contracts');
      setContracts(response.data);
    } catch (error) {
      console.error('Error fetching contracts:', error);
    }
  };

  const fetchFarmers = async () => {
    try {
      const response = await api.get('/api/farmers');
      setFarmers(response.data);
    } catch (error) {
      console.error('Error fetching farmers:', error);
    }
  };

  const handleAuth = async (e) => {
    e.preventDefault();
    try {
      const endpoint = authMode === 'login' ? '/api/auth/login' : '/api/auth/register';
      const response = await api.post(endpoint, formData);
      
      localStorage.setItem('token', response.data.token);
      setUser(response.data.user);
      setCurrentView('dashboard');
      setFormData({});
    } catch (error) {
      alert(error.response?.data?.detail || 'Authentication failed');
    }
  };

  const logout = () => {
    localStorage.removeItem('token');
    setUser(null);
    setCurrentView('auth');
    setFormData({});
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-green-50 to-blue-50 flex items-center justify-center">
        <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-green-600"></div>
      </div>
    );
  }

  if (currentView === 'auth') {
    return (
      <div className="min-h-screen bg-gradient-to-br from-green-50 to-blue-50 flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white rounded-2xl shadow-xl p-8">
          <div className="text-center mb-8">
            <h1 className="text-3xl font-bold text-gray-900 mb-2">🌾 FarmConnect</h1>
            <p className="text-gray-600">Connecting Farmers & Industries</p>
          </div>

          <div className="flex mb-6">
            <button
              onClick={() => setAuthMode('login')}
              className={`flex-1 py-2 px-4 rounded-l-lg font-medium ${
                authMode === 'login'
                  ? 'bg-green-600 text-white'
                  : 'bg-gray-100 text-gray-600'
              }`}
            >
              Login
            </button>
            <button
              onClick={() => setAuthMode('register')}
              className={`flex-1 py-2 px-4 rounded-r-lg font-medium ${
                authMode === 'register'
                  ? 'bg-green-600 text-white'
                  : 'bg-gray-100 text-gray-600'
              }`}
            >
              Register
            </button>
          </div>

          <form onSubmit={handleAuth} className="space-y-4">
            {authMode === 'register' && (
              <>
                <input
                  type="text"
                  placeholder="Full Name"
                  required
                  className="w-full px-4 py-3 rounded-lg border border-gray-300 focus:ring-2 focus:ring-green-500 focus:border-transparent"
                  value={formData.name || ''}
                  onChange={(e) => setFormData({...formData, name: e.target.value})}
                />
                <input
                  type="tel"
                  placeholder="Phone Number"
                  required
                  className="w-full px-4 py-3 rounded-lg border border-gray-300 focus:ring-2 focus:ring-green-500 focus:border-transparent"
                  value={formData.phone || ''}
                  onChange={(e) => setFormData({...formData, phone: e.target.value})}
                />
                <select
                  required
                  className="w-full px-4 py-3 rounded-lg border border-gray-300 focus:ring-2 focus:ring-green-500 focus:border-transparent"
                  value={formData.role || ''}
                  onChange={(e) => setFormData({...formData, role: e.target.value})}
                >
                  <option value="">Select Role</option>
                  <option value="farmer">👨‍🌾 Farmer</option>
                  <option value="buyer">🏭 Industry/Buyer</option>
                </select>
              </>
            )}
            <input
              type="email"
              placeholder="Email Address"
              required
              className="w-full px-4 py-3 rounded-lg border border-gray-300 focus:ring-2 focus:ring-green-500 focus:border-transparent"
              value={formData.email || ''}
              onChange={(e) => setFormData({...formData, email: e.target.value})}
            />
            <input
              type="password"
              placeholder="Password"
              required
              className="w-full px-4 py-3 rounded-lg border border-gray-300 focus:ring-2 focus:ring-green-500 focus:border-transparent"
              value={formData.password || ''}
              onChange={(e) => setFormData({...formData, password: e.target.value})}
            />
            <button
              type="submit"
              className="w-full bg-green-600 text-white py-3 rounded-lg font-semibold hover:bg-green-700 transition duration-200"
            >
              {authMode === 'login' ? 'Login' : 'Create Account'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <Header user={user} logout={logout} />
      <div className="container mx-auto px-4 py-8">
        {user?.role === 'farmer' ? (
          <FarmerDashboard
            user={user}
            landPlots={landPlots}
            setLandPlots={setLandPlots}
            crops={crops}
            contracts={contracts}
            setContracts={setContracts}
            currentView={currentView}
            setCurrentView={setCurrentView}
            fetchLandPlots={fetchLandPlots}
            fetchContracts={fetchContracts}
          />
        ) : (
          <BuyerDashboard
            user={user}
            landPlots={landPlots}
            setLandPlots={setLandPlots}
            crops={crops}
            contracts={contracts}
            setContracts={setContracts}
            farmers={farmers}
            setFarmers={setFarmers}
            currentView={currentView}
            setCurrentView={setCurrentView}
            fetchLandPlots={fetchLandPlots}
            fetchContracts={fetchContracts}
            fetchFarmers={fetchFarmers}
          />
        )}
      </div>
    </div>
  );
}

function Header({ user, logout }) {
  return (
    <header className="bg-white shadow-lg border-b border-gray-200">
      <div className="container mx-auto px-4 py-4 flex justify-between items-center">
        <div className="flex items-center space-x-4">
          <h1 className="text-2xl font-bold text-green-600">🌾 FarmConnect</h1>
          <span className="px-3 py-1 bg-green-100 text-green-800 rounded-full text-sm font-medium">
            {user?.role === 'farmer' ? '👨‍🌾 Farmer' : '🏭 Buyer'}
          </span>
        </div>
        <div className="flex items-center space-x-4">
          <span className="text-gray-700 font-medium">{user?.name}</span>
          <button
            onClick={logout}
            className="bg-red-500 text-white px-4 py-2 rounded-lg hover:bg-red-600 transition duration-200"
          >
            Logout
          </button>
        </div>
      </div>
    </header>
  );
}

function FarmerDashboard({ user, landPlots, setLandPlots, crops, contracts, setContracts, currentView, setCurrentView, fetchLandPlots, fetchContracts }) {
  const [showAddLand, setShowAddLand] = useState(false);
  
  useEffect(() => {
    fetchLandPlots();
    fetchContracts();
  }, []);

  return (
    <div>
      <div className="mb-8">
        <h2 className="text-3xl font-bold text-gray-900 mb-2">Welcome, {user.name}! 👋</h2>
        <p className="text-gray-600">Manage your farm lands and contracts</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
        <StatCard
          title="Land Plots"
          value={landPlots.length}
          icon="🌾"
          color="green"
        />
        <StatCard
          title="Active Contracts"
          value={contracts.filter(c => c.status === 'accepted').length}
          icon="📄"
          color="blue"
        />
        <StatCard
          title="Pending Offers"
          value={contracts.filter(c => c.status === 'pending').length}
          icon="⏳"
          color="yellow"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <div className="bg-white rounded-xl shadow-lg p-6">
          <div className="flex justify-between items-center mb-6">
            <h3 className="text-xl font-semibold text-gray-900">My Land Plots</h3>
            <button
              onClick={() => setShowAddLand(true)}
              className="bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700 transition duration-200"
            >
              + Add Land
            </button>
          </div>
          
          {landPlots.length === 0 ? (
            <div className="text-center py-8 text-gray-500">
              <div className="text-4xl mb-4">🌱</div>
              <p>No land plots added yet</p>
              <p className="text-sm">Add your first land plot to get started</p>
            </div>
          ) : (
            <div className="space-y-4">
              {landPlots.map(plot => (
                <LandPlotCard key={plot.id} plot={plot} />
              ))}
            </div>
          )}
        </div>

        <div className="bg-white rounded-xl shadow-lg p-6">
          <h3 className="text-xl font-semibold text-gray-900 mb-6">Contract Offers</h3>
          
          {contracts.length === 0 ? (
            <div className="text-center py-8 text-gray-500">
              <div className="text-4xl mb-4">📋</div>
              <p>No contract offers yet</p>
              <p className="text-sm">Buyers will send you contract offers</p>
            </div>
          ) : (
            <div className="space-y-4">
              {contracts.map(contract => (
                <ContractCard 
                  key={contract.id} 
                  contract={contract} 
                  crops={crops}
                  userRole="farmer"
                  onStatusUpdate={fetchContracts}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      {showAddLand && (
        <AddLandModal
          onClose={() => setShowAddLand(false)}
          onSuccess={() => {
            setShowAddLand(false);
            fetchLandPlots();
          }}
        />
      )}
    </div>
  );
}

function BuyerDashboard({ user, landPlots, setLandPlots, crops, contracts, setContracts, farmers, setFarmers, currentView, setCurrentView, fetchLandPlots, fetchContracts, fetchFarmers }) {
  const [showCreateContract, setShowCreateContract] = useState(false);
  
  useEffect(() => {
    fetchLandPlots();
    fetchContracts();
    fetchFarmers();
  }, []);

  return (
    <div>
      <div className="mb-8">
        <h2 className="text-3xl font-bold text-gray-900 mb-2">Welcome, {user.name}! 🏭</h2>
        <p className="text-gray-600">Find farmers and create contracts</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
        <StatCard
          title="Available Farms"
          value={landPlots.length}
          icon="🌾"
          color="green"
        />
        <StatCard
          title="Active Contracts"
          value={contracts.filter(c => c.status === 'accepted').length}
          icon="✅"
          color="green"
        />
        <StatCard
          title="Pending Contracts"
          value={contracts.filter(c => c.status === 'pending').length}
          icon="⏳"
          color="yellow"
        />
        <StatCard
          title="Registered Farmers"
          value={farmers.length}
          icon="👨‍🌾"
          color="blue"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <div className="bg-white rounded-xl shadow-lg p-6">
          <div className="flex justify-between items-center mb-6">
            <h3 className="text-xl font-semibold text-gray-900">Available Land Plots</h3>
            <button
              onClick={() => setShowCreateContract(true)}
              className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition duration-200"
            >
              + Create Contract
            </button>
          </div>
          
          {landPlots.length === 0 ? (
            <div className="text-center py-8 text-gray-500">
              <div className="text-4xl mb-4">🌱</div>
              <p>No land plots available</p>
              <p className="text-sm">Wait for farmers to register their lands</p>
            </div>
          ) : (
            <div className="space-y-4 max-h-96 overflow-y-auto">
              {landPlots.map(plot => (
                <LandPlotCard key={plot.id} plot={plot} showFarmerInfo={true} farmers={farmers} />
              ))}
            </div>
          )}
        </div>

        <div className="bg-white rounded-xl shadow-lg p-6">
          <h3 className="text-xl font-semibold text-gray-900 mb-6">My Contracts</h3>
          
          {contracts.length === 0 ? (
            <div className="text-center py-8 text-gray-500">
              <div className="text-4xl mb-4">📄</div>
              <p>No contracts created yet</p>
              <p className="text-sm">Create your first contract</p>
            </div>
          ) : (
            <div className="space-y-4 max-h-96 overflow-y-auto">
              {contracts.map(contract => (
                <ContractCard 
                  key={contract.id} 
                  contract={contract} 
                  crops={crops}
                  userRole="buyer"
                  onStatusUpdate={fetchContracts}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      {showCreateContract && (
        <CreateContractModal
          onClose={() => setShowCreateContract(false)}
          onSuccess={() => {
            setShowCreateContract(false);
            fetchContracts();
          }}
          landPlots={landPlots}
          crops={crops}
          farmers={farmers}
        />
      )}
    </div>
  );
}

function StatCard({ title, value, icon, color }) {
  const colorClasses = {
    green: 'bg-green-50 text-green-800 border-green-200',
    blue: 'bg-blue-50 text-blue-800 border-blue-200',
    yellow: 'bg-yellow-50 text-yellow-800 border-yellow-200',
    red: 'bg-red-50 text-red-800 border-red-200'
  };

  return (
    <div className={`rounded-xl border-2 p-6 ${colorClasses[color]}`}>
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm font-medium opacity-80">{title}</p>
          <p className="text-2xl font-bold">{value}</p>
        </div>
        <div className="text-3xl">{icon}</div>
      </div>
    </div>
  );
}

function LandPlotCard({ plot, showFarmerInfo = false, farmers = [] }) {
  const farmer = farmers.find(f => f.id === plot.farmer_id);
  
  return (
    <div className="border border-gray-200 rounded-lg p-4 hover:shadow-md transition duration-200">
      <div className="flex justify-between items-start mb-2">
        <h4 className="font-semibold text-gray-900">{plot.name}</h4>
        <span className="bg-green-100 text-green-800 px-2 py-1 rounded-full text-sm">
          {plot.area_acres} acres
        </span>
      </div>
      
      {showFarmerInfo && farmer && (
        <div className="mb-2">
          <p className="text-sm text-gray-600">
            <span className="font-medium">Farmer:</span> {farmer.name}
          </p>
          <p className="text-sm text-gray-600">
            <span className="font-medium">Contact:</span> {farmer.phone}
          </p>
        </div>
      )}
      
      <div className="grid grid-cols-2 gap-4 text-sm text-gray-600">
        <div>
          <span className="font-medium">Soil:</span> {plot.soil_type}
        </div>
        <div>
          <span className="font-medium">Irrigation:</span> {plot.irrigation_type}
        </div>
      </div>
      
      {plot.previous_crops.length > 0 && (
        <div className="mt-2">
          <span className="text-sm font-medium text-gray-600">Previous Crops:</span>
          <div className="flex flex-wrap gap-1 mt-1">
            {plot.previous_crops.map((crop, index) => (
              <span key={index} className="bg-gray-100 text-gray-700 px-2 py-1 rounded text-xs">
                {crop}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function ContractCard({ contract, crops, userRole, onStatusUpdate }) {
  const crop = crops.find(c => c.id === contract.crop_id);
  
  const handleStatusUpdate = async (status) => {
    try {
      const formData = new FormData();
      formData.append('status', status);
      
      await api.put(`/api/contracts/${contract.id}/status`, formData);
      onStatusUpdate();
    } catch (error) {
      alert('Failed to update contract status');
    }
  };

  const getStatusBadge = (status) => {
    const badges = {
      pending: 'bg-yellow-100 text-yellow-800',
      accepted: 'bg-green-100 text-green-800',
      rejected: 'bg-red-100 text-red-800',
      completed: 'bg-blue-100 text-blue-800'
    };
    return badges[status] || badges.pending;
  };

  return (
    <div className="border border-gray-200 rounded-lg p-4 hover:shadow-md transition duration-200">
      <div className="flex justify-between items-start mb-3">
        <div>
          <h4 className="font-semibold text-gray-900">{crop?.name || 'Unknown Crop'}</h4>
          <p className="text-sm text-gray-600">₹{contract.price_per_unit}/kg</p>
        </div>
        <span className={`px-3 py-1 rounded-full text-sm font-medium ${getStatusBadge(contract.status)}`}>
          {contract.status}
        </span>
      </div>
      
      <div className="grid grid-cols-2 gap-4 text-sm text-gray-600 mb-3">
        <div>
          <span className="font-medium">Quantity:</span> {contract.quantity_required} tons
        </div>
        <div>
          <span className="font-medium">Duration:</span> {contract.contract_start_date} to {contract.contract_end_date}
        </div>
      </div>
      
      <div className="text-sm text-gray-600 mb-3">
        <span className="font-medium">Payment Terms:</span> {contract.payment_terms}
      </div>
      
      {contract.status === 'pending' && userRole === 'farmer' && (
        <div className="flex space-x-2">
          <button
            onClick={() => handleStatusUpdate('accepted')}
            className="flex-1 bg-green-600 text-white py-2 px-4 rounded-lg text-sm hover:bg-green-700 transition duration-200"
          >
            Accept
          </button>
          <button
            onClick={() => handleStatusUpdate('rejected')}
            className="flex-1 bg-red-600 text-white py-2 px-4 rounded-lg text-sm hover:bg-red-700 transition duration-200"
          >
            Reject
          </button>
        </div>
      )}
    </div>
  );
}

function AddLandModal({ onClose, onSuccess }) {
  const [formData, setFormData] = useState({
    name: '',
    area_acres: '',
    soil_type: '',
    irrigation_type: '',
    coordinates: [],
    previous_crops: []
  });
  const [mapCenter] = useState([20.5937, 78.9629]); // India center
  const [markers, setMarkers] = useState([]);
  const [cropInput, setCropInput] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (markers.length < 3) {
      alert('Please mark at least 3 points on the map to define your land boundary');
      return;
    }

    try {
      const landData = {
        ...formData,
        area_acres: parseFloat(formData.area_acres),
        coordinates: markers.map(marker => [marker.lat, marker.lng]),
        previous_crops: formData.previous_crops
      };

      await api.post('/api/land-plots', landData);
      onSuccess();
    } catch (error) {
      alert('Failed to add land plot');
    }
  };

  const handleMapClick = (e) => {
    const newMarker = { lat: e.latlng.lat, lng: e.latlng.lng };
    setMarkers([...markers, newMarker]);
  };

  const addCrop = () => {
    if (cropInput.trim() && !formData.previous_crops.includes(cropInput.trim())) {
      setFormData({
        ...formData,
        previous_crops: [...formData.previous_crops, cropInput.trim()]
      });
      setCropInput('');
    }
  };

  const removeCrop = (cropToRemove) => {
    setFormData({
      ...formData,
      previous_crops: formData.previous_crops.filter(crop => crop !== cropToRemove)
    });
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-xl max-w-4xl w-full max-h-screen overflow-y-auto">
        <div className="p-6">
          <div className="flex justify-between items-center mb-6">
            <h3 className="text-2xl font-bold text-gray-900">Add New Land Plot</h3>
            <button onClick={onClose} className="text-gray-500 hover:text-gray-700">
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12"></path>
              </svg>
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Land Name</label>
                <input
                  type="text"
                  required
                  className="w-full px-4 py-3 rounded-lg border border-gray-300 focus:ring-2 focus:ring-green-500 focus:border-transparent"
                  value={formData.name}
                  onChange={(e) => setFormData({...formData, name: e.target.value})}
                  placeholder="e.g., North Field, Main Plot"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Area (Acres)</label>
                <input
                  type="number"
                  step="0.1"
                  required
                  className="w-full px-4 py-3 rounded-lg border border-gray-300 focus:ring-2 focus:ring-green-500 focus:border-transparent"
                  value={formData.area_acres}
                  onChange={(e) => setFormData({...formData, area_acres: e.target.value})}
                  placeholder="e.g., 2.5"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Soil Type</label>
                <select
                  required
                  className="w-full px-4 py-3 rounded-lg border border-gray-300 focus:ring-2 focus:ring-green-500 focus:border-transparent"
                  value={formData.soil_type}
                  onChange={(e) => setFormData({...formData, soil_type: e.target.value})}
                >
                  <option value="">Select Soil Type</option>
                  <option value="Clay">Clay</option>
                  <option value="Sandy">Sandy</option>
                  <option value="Loamy">Loamy</option>
                  <option value="Silt">Silt</option>
                  <option value="Black Cotton">Black Cotton</option>
                  <option value="Red Soil">Red Soil</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Irrigation Type</label>
                <select
                  required
                  className="w-full px-4 py-3 rounded-lg border border-gray-300 focus:ring-2 focus:ring-green-500 focus:border-transparent"
                  value={formData.irrigation_type}
                  onChange={(e) => setFormData({...formData, irrigation_type: e.target.value})}
                >
                  <option value="">Select Irrigation</option>
                  <option value="Drip Irrigation">Drip Irrigation</option>
                  <option value="Sprinkler">Sprinkler</option>
                  <option value="Flood/Basin">Flood/Basin</option>
                  <option value="Rainfed">Rainfed</option>
                  <option value="Tube Well">Tube Well</option>
                  <option value="Canal">Canal</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Previous Crops</label>
              <div className="flex space-x-2 mb-2">
                <input
                  type="text"
                  className="flex-1 px-4 py-2 rounded-lg border border-gray-300 focus:ring-2 focus:ring-green-500 focus:border-transparent"
                  value={cropInput}
                  onChange={(e) => setCropInput(e.target.value)}
                  placeholder="Enter crop name"
                  onKeyPress={(e) => e.key === 'Enter' && (e.preventDefault(), addCrop())}
                />
                <button
                  type="button"
                  onClick={addCrop}
                  className="bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700 transition duration-200"
                >
                  Add
                </button>
              </div>
              <div className="flex flex-wrap gap-2">
                {formData.previous_crops.map((crop, index) => (
                  <span
                    key={index}
                    className="bg-green-100 text-green-800 px-3 py-1 rounded-full text-sm flex items-center space-x-2"
                  >
                    <span>{crop}</span>
                    <button
                      type="button"
                      onClick={() => removeCrop(crop)}
                      className="text-green-600 hover:text-green-800"
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Mark Land Boundary</label>
              <p className="text-sm text-gray-600 mb-4">Click on the map to mark the corners of your land (minimum 3 points)</p>
              <div className="h-96 rounded-lg overflow-hidden border border-gray-300">
                <MapContainer
                  center={mapCenter}
                  zoom={6}
                  style={{ height: '100%', width: '100%' }}
                  onClick={handleMapClick}
                >
                  <TileLayer
                    url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                    attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                  />
                  {markers.map((marker, index) => (
                    <Marker key={index} position={[marker.lat, marker.lng]}>
                      <Popup>Point {index + 1}</Popup>
                    </Marker>
                  ))}
                  {markers.length > 2 && (
                    <Polygon positions={markers.map(m => [m.lat, m.lng])} color="green" />
                  )}
                </MapContainer>
              </div>
              <div className="flex justify-between items-center mt-2">
                <p className="text-sm text-gray-600">Points marked: {markers.length}</p>
                <button
                  type="button"
                  onClick={() => setMarkers([])}
                  className="text-red-600 hover:text-red-800 text-sm"
                >
                  Clear all points
                </button>
              </div>
            </div>

            <div className="flex space-x-4">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 bg-gray-300 text-gray-700 py-3 rounded-lg font-semibold hover:bg-gray-400 transition duration-200"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="flex-1 bg-green-600 text-white py-3 rounded-lg font-semibold hover:bg-green-700 transition duration-200"
              >
                Add Land Plot
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}

function CreateContractModal({ onClose, onSuccess, landPlots, crops, farmers }) {
  const [formData, setFormData] = useState({
    farmer_id: '',
    land_plot_id: '',
    crop_id: '',
    quantity_required: '',
    price_per_unit: '',
    contract_start_date: '',
    contract_end_date: '',
    payment_terms: '',
    quality_parameters: {}
  });

  const availablePlots = landPlots.filter(plot => plot.farmer_id === formData.farmer_id);

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      const contractData = {
        ...formData,
        quantity_required: parseFloat(formData.quantity_required),
        price_per_unit: parseFloat(formData.price_per_unit),
        quality_parameters: {
          moisture_content: '12%',
          purity: '95%',
          grade: 'A'
        }
      };

      await api.post('/api/contracts', contractData);
      onSuccess();
    } catch (error) {
      alert('Failed to create contract');
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-xl max-w-2xl w-full max-h-screen overflow-y-auto">
        <div className="p-6">
          <div className="flex justify-between items-center mb-6">
            <h3 className="text-2xl font-bold text-gray-900">Create New Contract</h3>
            <button onClick={onClose} className="text-gray-500 hover:text-gray-700">
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12"></path>
              </svg>
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Select Farmer</label>
                <select
                  required
                  className="w-full px-4 py-3 rounded-lg border border-gray-300 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  value={formData.farmer_id}
                  onChange={(e) => setFormData({...formData, farmer_id: e.target.value, land_plot_id: ''})}
                >
                  <option value="">Choose Farmer</option>
                  {farmers.map(farmer => (
                    <option key={farmer.id} value={farmer.id}>
                      {farmer.name} - {farmer.phone}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Select Land Plot</label>
                <select
                  required
                  className="w-full px-4 py-3 rounded-lg border border-gray-300 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  value={formData.land_plot_id}
                  onChange={(e) => setFormData({...formData, land_plot_id: e.target.value})}
                  disabled={!formData.farmer_id}
                >
                  <option value="">Choose Land Plot</option>
                  {availablePlots.map(plot => (
                    <option key={plot.id} value={plot.id}>
                      {plot.name} ({plot.area_acres} acres)
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Crop Type</label>
                <select
                  required
                  className="w-full px-4 py-3 rounded-lg border border-gray-300 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  value={formData.crop_id}
                  onChange={(e) => setFormData({...formData, crop_id: e.target.value})}
                >
                  <option value="">Select Crop</option>
                  {crops.map(crop => (
                    <option key={crop.id} value={crop.id}>
                      {crop.name} ({crop.category})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Quantity Required (tons)</label>
                <input
                  type="number"
                  step="0.1"
                  required
                  className="w-full px-4 py-3 rounded-lg border border-gray-300 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  value={formData.quantity_required}
                  onChange={(e) => setFormData({...formData, quantity_required: e.target.value})}
                  placeholder="e.g., 5.0"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Price per Unit (₹/kg)</label>
                <input
                  type="number"
                  step="0.01"
                  required
                  className="w-full px-4 py-3 rounded-lg border border-gray-300 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  value={formData.price_per_unit}
                  onChange={(e) => setFormData({...formData, price_per_unit: e.target.value})}
                  placeholder="e.g., 25.50"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Contract Start Date</label>
                <input
                  type="date"
                  required
                  className="w-full px-4 py-3 rounded-lg border border-gray-300 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  value={formData.contract_start_date}
                  onChange={(e) => setFormData({...formData, contract_start_date: e.target.value})}
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Contract End Date</label>
                <input
                  type="date"
                  required
                  className="w-full px-4 py-3 rounded-lg border border-gray-300 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  value={formData.contract_end_date}
                  onChange={(e) => setFormData({...formData, contract_end_date: e.target.value})}
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Payment Terms</label>
              <textarea
                required
                rows="3"
                className="w-full px-4 py-3 rounded-lg border border-gray-300 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                value={formData.payment_terms}
                onChange={(e) => setFormData({...formData, payment_terms: e.target.value})}
                placeholder="e.g., 30% advance, 70% on delivery. Payment within 15 days of quality approval."
              />
            </div>

            <div className="flex space-x-4">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 bg-gray-300 text-gray-700 py-3 rounded-lg font-semibold hover:bg-gray-400 transition duration-200"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="flex-1 bg-blue-600 text-white py-3 rounded-lg font-semibold hover:bg-blue-700 transition duration-200"
              >
                Create Contract
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}

export default App;