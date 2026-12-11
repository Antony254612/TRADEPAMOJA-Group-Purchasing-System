
import { Routes, Route } from 'react-router-dom';

import Home from './pages/Home';
import Products from './pages/Products';
import Suppliers from './pages/Suppliers';
import Groups from './pages/Groups';
import Register from './pages/Register';
import Login from './pages/Login';

import Dashboard from './pages/Dashboard';
import SupplierDashboard from './pages/SupplierDashboard';
import SupplierOrders from './pages/SupplierOrders';

import MyGroups from './pages/MyGroups';
import MyOrders from './pages/MyOrders';
import CreateGroup from './pages/CreateGroup';

import ProtectedRoute from './components/ProtectedRoute';

function App() {
    return (
        <Routes>
            {/* Public routes */}
            <Route path="/" element={<Home />} />
            <Route path="/products" element={<Products />} />
            <Route path="/suppliers" element={<Suppliers />} />
            <Route path="/register" element={<Register />} />
            <Route path="/login" element={<Login />} />

            {/* Routes accessible to authenticated users */}
            <Route element={<ProtectedRoute />}>
                <Route path="/groups" element={<Groups />} />
                <Route path="/create-group" element={<CreateGroup />} />
            </Route>

            {/* Trader-only routes */}
            <Route
                element={
                    <ProtectedRoute allowedRoles={['TRADER']} />
                }
            >
                <Route path="/dashboard" element={<Dashboard />} />
                <Route path="/my-groups" element={<MyGroups />} />
                <Route path="/my-orders" element={<MyOrders />} />
            </Route>

            {/* Supplier-only routes */}
            <Route
                element={
                    <ProtectedRoute allowedRoles={['SUPPLIER']} />
                }
            >
                <Route
                    path="/supplier-dashboard"
                    element={<SupplierDashboard />}
                />

                <Route
                    path="/supplier-orders"
                    element={<SupplierOrders />}
                />
            </Route>
        </Routes>
    );
}

export default App;
