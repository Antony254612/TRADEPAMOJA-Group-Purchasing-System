
import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import Brand from '../components/Brand';
import api from '../services/api';
import './SupplierDashboard.css';

function SupplierDashboard() {
    const { user, logout } = useAuth();
    const navigate = useNavigate();

    const [dashboard, setDashboard] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    const fetchDashboardData = useCallback(async () => {
        try {
            setLoading(true);
            setError('');

            const response = await api.get('supplier/dashboard/');
            setDashboard(response.data);

        } catch (err) {
            console.error('Supplier dashboard error:', err);

            setError(
                err.response?.data?.error ||
                err.response?.data?.detail ||
                'Unable to load supplier dashboard. Please try again.'
            );

        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchDashboardData();
    }, [fetchDashboardData]);

    const handleLogout = async () => {
        await logout();
        navigate('/login');
    };

    const formatCurrency = (amount) => {
        return `KES ${Number(amount).toLocaleString('en-KE', {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
        })}`;
    };

    const formatDate = (date) => {
        if (!date) return '—';

        return new Date(date).toLocaleDateString('en-KE', {
            day: 'numeric',
            month: 'short',
            year: 'numeric',
        });
    };

    const getStatusClass = (status) => {
        switch (status) {
            case 'PENDING':
                return 'supplier-status pending';

            case 'CONFIRMED':
                return 'supplier-status confirmed';

            case 'PROCESSING':
                return 'supplier-status processing';

            case 'FULFILLED':
                return 'supplier-status fulfilled';

            case 'CANCELLED':
                return 'supplier-status cancelled';

            default:
                return 'supplier-status';
        }
    };

    if (loading) {
        return (
            <div className="supplier-dashboard-loading">
                <div className="spinner-border text-success" role="status">
                    <span className="visually-hidden">Loading...</span>
                </div>
                <p>Loading supplier dashboard...</p>
            </div>
        );
    }

    if (error) {
        return (
            <div className="supplier-dashboard-page">
                <div className="supplier-error-container">
                    <div className="alert alert-danger">
                        {error}
                    </div>

                    <button
                        className="supplier-primary-button"
                        onClick={fetchDashboardData}
                    >
                        Try Again
                    </button>
                </div>
            </div>
        );
    }

    if (!dashboard) return null;

    return (
        <div className="supplier-dashboard-page">

            {/* Sidebar */}
            <aside className="supplier-sidebar">

                <div className="supplier-brand">
                    <Brand
                        to="/supplier-dashboard"
                        size="compact"
                        className="tp-sidebar-brand"
                    />

                    <span className="supplier-portal-label">
                        Supplier Portal
                    </span>
                </div>

                <nav className="supplier-sidebar-nav">

                    <span className="supplier-nav-label">
                        MAIN MENU
                    </span>

                    <Link
                        to="/supplier-dashboard"
                        className="supplier-nav-link active"
                    >
                        <span>▦</span>
                        Dashboard
                    </Link>

                    <Link
                        to="/products"
                        className="supplier-nav-link"
                    >
                        <span>▣</span>
                        Explore Products
                    </Link>

                    <Link
                        to="/groups"
                        className="supplier-nav-link"
                    >
                        <span>◫</span>
                        Purchasing Groups
                    </Link>

                    <Link
                        to="/supplier-orders"
                        className="supplier-nav-link"
                    >
                        <span>▤</span>
                        Incoming Orders
                    </Link>

                    <Link
                        to="/create-group"
                        className="supplier-nav-link"
                    >
                        <span>＋</span>
                        Create Group
                    </Link>

                    <span className="supplier-nav-label">
                        ACCOUNT
                    </span>

                    <Link
                        to="/suppliers"
                        className="supplier-nav-link"
                    >
                        <span>◇</span>
                        Supplier Directory
                    </Link>

                </nav>

                <div className="supplier-sidebar-bottom">
                    <div className="supplier-account">
                        <div className="supplier-avatar">
                            {dashboard.business_name?.charAt(0) || 'S'}
                        </div>

                        <div className="supplier-account-info">
                            <strong>{dashboard.business_name}</strong>
                            <span>Supplier Account</span>
                        </div>
                    </div>

                    <button
                        className="supplier-logout-button"
                        onClick={handleLogout}
                    >
                        ↪ Log Out
                    </button>
                </div>

            </aside>

            {/* Main content */}
            <main className="supplier-main">

                <header className="supplier-topbar">
                    <div>
                        <h1>Supplier Dashboard</h1>
                        <p>Manage your business and purchasing orders.</p>
                    </div>

                    <div className="supplier-profile-status">
                        <span className="supplier-online-dot"></span>

                        {dashboard.is_verified
                            ? 'Verified Supplier'
                            : 'Verification Pending'}
                    </div>
                </header>

                <section className="supplier-welcome">
                    <div>
                        <span className="supplier-eyebrow">
                            BUSINESS OVERVIEW
                        </span>

                        <h2>
                            Welcome back, {dashboard.business_name}
                        </h2>

                        <p>
                            Monitor your products, purchasing groups
                            and incoming customer orders from one place.
                        </p>

                        <div className="supplier-business-location">
                            <span>⌖</span>
                            {dashboard.business_location}
                        </div>
                    </div>

                    <div className="supplier-welcome-icon">
                        ◈
                    </div>
                </section>

                {/* Statistics */}
                <section className="supplier-stats-grid">

                    <div className="supplier-stat-card">
                        <div className="supplier-stat-icon products-icon">
                            ▣
                        </div>

                        <div className="supplier-stat-label">
                            Total Products
                        </div>

                        <div className="supplier-stat-value">
                            {dashboard.total_products}
                        </div>

                        <div className="supplier-stat-note">
                            {dashboard.available_products} currently available
                        </div>
                    </div>

                    <div className="supplier-stat-card">
                        <div className="supplier-stat-icon groups-icon">
                            ◫
                        </div>

                        <div className="supplier-stat-label">
                            Active Groups
                        </div>

                        <div className="supplier-stat-value">
                            {dashboard.active_groups}
                        </div>

                        <div className="supplier-stat-note">
                            Open purchasing groups
                        </div>
                    </div>

                    <div className="supplier-stat-card">
                        <div className="supplier-stat-icon orders-icon">
                            ◈
                        </div>

                        <div className="supplier-stat-label">
                            Incoming Orders
                        </div>

                        <div className="supplier-stat-value">
                            {dashboard.incoming_orders}
                        </div>

                        <div className="supplier-stat-note">
                            All received orders
                        </div>
                    </div>

                    <div className="supplier-stat-card">
                        <div className="supplier-stat-icon pending-icon">
                            ◷
                        </div>

                        <div className="supplier-stat-label">
                            Pending Approvals
                        </div>

                        <div className="supplier-stat-value">
                            {dashboard.pending_approvals}
                        </div>

                        <div className="supplier-stat-note">
                            Awaiting your approval
                        </div>
                    </div>

                </section>

                {/* Quick actions */}
                <section className="supplier-section">
                    <div className="supplier-section-heading">
                        <div>
                            <h2>Quick Actions</h2>
                            <p>Access your frequently used features.</p>
                        </div>
                    </div>

                    <div className="supplier-actions-grid">

                        <Link
                            to="/products"
                            className="supplier-action-card"
                        >
                            <span className="supplier-action-icon">▣</span>

                            <div>
                                <strong>Explore Products</strong>
                                <span>View available products</span>
                            </div>

                            <span className="supplier-action-arrow">→</span>
                        </Link>

                        <Link
                            to="/create-group"
                            className="supplier-action-card"
                        >
                            <span className="supplier-action-icon">＋</span>

                            <div>
                                <strong>Create Purchasing Group</strong>
                                <span>Start a new bulk purchase</span>
                            </div>

                            <span className="supplier-action-arrow">→</span>
                        </Link>

                        <Link
                            to="/groups"
                            className="supplier-action-card"
                        >
                            <span className="supplier-action-icon">◫</span>

                            <div>
                                <strong>View Purchasing Groups</strong>
                                <span>Monitor active groups</span>
                            </div>

                            <span className="supplier-action-arrow">→</span>
                        </Link>

                        <Link
                            to="/supplier-orders"
                            className="supplier-action-card"
                        >
                            <span className="supplier-action-icon">▤</span>

                            <div>
                                <strong>Manage Incoming Orders</strong>
                                <span>Review orders and approve purchases</span>
                            </div>

                            <span className="supplier-action-arrow">→</span>
                        </Link>

                    </div>
                </section>

                {/* Recent orders */}
                <section className="supplier-section supplier-orders-section">

                    <div className="supplier-section-heading">
                        <div>
                            <h2>Recent Orders</h2>
                            <p>Latest orders placed with your business.</p>
                        </div>

                        <div>
                            <button
                                className="supplier-refresh-button"
                                onClick={fetchDashboardData}
                            >
                                ↻ Refresh
                            </button>

                            <Link
                                to="/supplier-orders"
                                className="supplier-refresh-button"
                                style={{
                                    marginLeft: '10px',
                                    textDecoration: 'none',
                                    display: 'inline-block',
                                }}
                            >
                                View All Orders →
                            </Link>
                        </div>
                    </div>

                    {dashboard.recent_orders?.length > 0 ? (

                        <div className="supplier-orders-table-wrapper">

                            <table className="supplier-orders-table">
                                <thead>
                                <tr>
                                    <th>ORDER</th>
                                    <th>PURCHASING GROUP</th>
                                    <th>PRODUCTS</th>
                                    <th>AMOUNT</th>
                                    <th>DATE</th>
                                    <th>STATUS</th>
                                </tr>
                                </thead>

                                <tbody>
                                {dashboard.recent_orders.map((order) => (
                                    <tr key={order.id}>
                                        <td>
                                            <strong>#{order.id}</strong>
                                        </td>

                                        <td>
                                            {order.group_title}
                                        </td>

                                        <td>
                                            {order.items?.length || 0} items
                                        </td>

                                        <td className="supplier-order-amount">
                                            {formatCurrency(order.total_amount)}
                                        </td>

                                        <td>
                                            {formatDate(order.created_at)}
                                        </td>

                                        <td>
                                                <span className={getStatusClass(order.status)}>
                                                    {order.status}
                                                </span>
                                        </td>
                                    </tr>
                                ))}
                                </tbody>
                            </table>

                        </div>

                    ) : (

                        <div className="supplier-empty-orders">
                            <div>▤</div>
                            <h3>No orders yet</h3>

                            <p>
                                Orders generated from your purchasing groups
                                will appear here.
                            </p>
                        </div>

                    )}

                </section>

                <footer className="supplier-footer">
                    <span>© {new Date().getFullYear()} TradePamoja</span>
                    <span>
                        Powering collective purchasing for small businesses.
                    </span>
                </footer>

            </main>

        </div>
    );
}

export default SupplierDashboard;
