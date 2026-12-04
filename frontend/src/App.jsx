
import { Routes, Route, Link, useNavigate } from 'react-router-dom';

import Products from './pages/Products';
import Suppliers from './pages/Suppliers';
import Groups from './pages/Groups';
import Register from './pages/Register';
import Login from './pages/Login';
import { useAuth } from './context/AuthContext';
import Dashboard from './pages/Dashboard';

import ProtectedRoute from './components/ProtectedRoute';


function Home() {
    const { user, logout, isAuthenticated } = useAuth();
    const navigate = useNavigate();

    const handleLogout = async () => {
        await logout();
        navigate('/login');
    };

    return (
        <div className="container mt-5">
            <h1>Welcome to TradePamoja</h1>

            <p>
                Powering collective purchasing for small businesses.
            </p>

            {isAuthenticated && (
                <div className="alert alert-success">
                    Welcome, {user.username}!
                </div>
            )}

            <Link to="/products" className="btn btn-primary me-2">
                Explore Products
            </Link>

            <Link to="/suppliers" className="btn btn-outline-primary me-2">
                Explore Suppliers
            </Link>

            <Link to="/groups" className="btn btn-success me-2">
                Explore Groups
            </Link>

            {!isAuthenticated ? (
                <>
                    <Link to="/register" className="btn btn-dark me-2">
                        Register
                    </Link>

                    <Link to="/login" className="btn btn-outline-dark">
                        Log In
                    </Link>
                </>
            ) : (
                <button
                    onClick={handleLogout}
                    className="btn btn-danger"
                >
                    Log Out
                </button>
            )}
        </div>
    );
}


function App() {
    return (
        <Routes>
            <Route path="/" element={<Home />} />

            <Route path="/products" element={<Products />} />
            <Route path="/suppliers" element={<Suppliers />} />

            <Route path="/register" element={<Register />} />
            <Route path="/login" element={<Login />} />

            <Route element={<ProtectedRoute />}>
                <Route path="/dashboard" element={<Dashboard />} />
                <Route path="/groups" element={<Groups />} />
            </Route>
        </Routes>
    );
}

export default App;
