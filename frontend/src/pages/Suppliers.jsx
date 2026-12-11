
import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import Brand from '../components/Brand';
import api from '../services/api';
import './Suppliers.css';

function Suppliers() {
    const { user, logout, isAuthenticated } = useAuth();
    const navigate = useNavigate();

    const [suppliers, setSuppliers] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [searchTerm, setSearchTerm] = useState('');
    const [retryCount, setRetryCount] = useState(0);

    const isSupplier = user?.role === 'SUPPLIER';
    const isTrader = user?.role === 'TRADER';

    const dashboardLink = isSupplier
        ? '/supplier-dashboard'
        : '/dashboard';

    const handleLogout = async () => {
        try {
            await logout();
            navigate('/login');
        } catch (err) {
            console.error('Logout error:', err);
        }
    };

    useEffect(() => {
        let isMounted = true;

        const fetchSuppliers = async () => {
            setLoading(true);
            setError('');

            try {
                const response = await api.get('suppliers/');

                const data = Array.isArray(response.data)
                    ? response.data
                    : response.data?.results || [];

                if (isMounted) {
                    setSuppliers(data);
                }
            } catch (err) {
                console.error('Supplier fetching error:', err);

                if (isMounted) {
                    setError(
                        'Unable to load suppliers. Please check your connection and try again.'
                    );
                }
            } finally {
                if (isMounted) {
                    setLoading(false);
                }
            }
        };

        fetchSuppliers();

        return () => {
            isMounted = false;
        };
    }, [retryCount]);

    const filteredSuppliers = useMemo(() => {
        const query = searchTerm.trim().toLowerCase();

        if (!query) {
            return suppliers;
        }

        return suppliers.filter((supplier) => {
            const searchableText = [
                supplier.business_name,
                supplier.business_description,
                supplier.location,
            ]
                .filter(Boolean)
                .join(' ')
                .toLowerCase();

            return searchableText.includes(query);
        });
    }, [suppliers, searchTerm]);

    const handleRetry = () => {
        setRetryCount((previous) => previous + 1);
    };

    const clearSearch = () => {
        setSearchTerm('');
    };

    return (
        <div className="suppliers-page">

            {/* NAVIGATION */}
            <header className="suppliers-header">
                <Brand to="/" />

                <nav className="suppliers-nav">

                    {isAuthenticated ? (
                        <>
                            <Link to={dashboardLink}>
                                Dashboard
                            </Link>

                            <Link to="/products">
                                Explore Products
                            </Link>

                            <Link to="/suppliers" className="active">
                                Suppliers
                            </Link>

                            <Link to="/groups">
                                Purchasing Groups
                            </Link>

                            {isTrader && (
                                <>
                                    <Link to="/my-groups">
                                        My Groups
                                    </Link>

                                    <Link to="/my-orders">
                                        My Orders
                                    </Link>
                                </>
                            )}

                            {isSupplier && (
                                <Link to="/supplier-orders">
                                    Incoming Orders
                                </Link>
                            )}

                            <button
                                type="button"
                                onClick={handleLogout}
                                style={{
                                    background: 'transparent',
                                    border: 'none',
                                    color: '#dce8df',
                                    fontSize: '13px',
                                    fontFamily: 'inherit',
                                    cursor: 'pointer',
                                    whiteSpace: 'nowrap',
                                }}
                            >
                                Log Out
                            </button>
                        </>
                    ) : (
                        <>
                            <Link to="/products">
                                Explore Products
                            </Link>

                            <Link to="/suppliers" className="active">
                                Suppliers
                            </Link>

                            <Link to="/login">
                                Login
                            </Link>

                            <Link to="/register">
                                Get Started
                            </Link>
                        </>
                    )}

                </nav>
            </header>

            <main className="suppliers-content">

                {/* INTRODUCTION */}
                <section className="suppliers-intro">
                    <span className="suppliers-eyebrow">
                        Trusted Business Partners
                    </span>

                    <h1>Discover Verified Suppliers</h1>

                    <p>
                        Connect with verified wholesale suppliers and
                        discover businesses offering products for
                        collective purchasing.
                    </p>
                </section>

                {/* SEARCH */}
                {!loading && !error && suppliers.length > 0 && (
                    <section className="suppliers-toolbar">
                        <div className="suppliers-search">
                            <span className="suppliers-search-icon">
                                ⌕
                            </span>

                            <input
                                type="search"
                                placeholder="Search suppliers by name, description or location..."
                                value={searchTerm}
                                onChange={(event) =>
                                    setSearchTerm(event.target.value)
                                }
                                aria-label="Search suppliers"
                            />

                            {searchTerm && (
                                <button
                                    type="button"
                                    className="suppliers-clear-search"
                                    onClick={clearSearch}
                                    aria-label="Clear search"
                                >
                                    ×
                                </button>
                            )}
                        </div>

                        <p className="suppliers-results-count">
                            Showing <strong>{filteredSuppliers.length}</strong>{' '}
                            of <strong>{suppliers.length}</strong> suppliers
                        </p>
                    </section>
                )}

                {/* LOADING */}
                {loading && (
                    <div className="suppliers-message">
                        <div className="suppliers-spinner"></div>
                        <h3>Loading suppliers</h3>
                        <p>Please wait while we find verified suppliers.</p>
                    </div>
                )}

                {/* ERROR */}
                {!loading && error && (
                    <div className="suppliers-message suppliers-error">
                        <div className="suppliers-message-icon">!</div>
                        <h3>Unable to load suppliers</h3>
                        <p>{error}</p>

                        <button
                            type="button"
                            className="suppliers-retry-button"
                            onClick={handleRetry}
                        >
                            Try Again
                        </button>
                    </div>
                )}

                {/* EMPTY SUPPLIERS */}
                {!loading && !error && suppliers.length === 0 && (
                    <div className="suppliers-message">
                        <div className="suppliers-message-icon">♧</div>
                        <h3>No verified suppliers available</h3>
                        <p>
                            There are currently no verified suppliers
                            available. Please check again later.
                        </p>
                    </div>
                )}

                {/* NO SEARCH RESULTS */}
                {!loading &&
                    !error &&
                    suppliers.length > 0 &&
                    filteredSuppliers.length === 0 && (
                        <div className="suppliers-message">
                            <div className="suppliers-message-icon">⌕</div>
                            <h3>No matching suppliers found</h3>
                            <p>
                                We couldn't find a supplier matching
                                "{searchTerm}". Try another search term.
                            </p>

                            <button
                                type="button"
                                className="suppliers-retry-button"
                                onClick={clearSearch}
                            >
                                Clear Search
                            </button>
                        </div>
                    )}

                {/* SUPPLIER CARDS */}
                {!loading &&
                    !error &&
                    filteredSuppliers.length > 0 && (
                        <section className="suppliers-grid">

                            {filteredSuppliers.map((supplier) => (
                                <article
                                    className="supplier-card"
                                    key={supplier.id}
                                >
                                    <div className="supplier-card-top">
                                        <div className="supplier-icon">
                                            ♧
                                        </div>

                                        {supplier.is_verified && (
                                            <span className="supplier-verified">
                                                <span className="supplier-verified-dot"></span>
                                                Verified Supplier
                                            </span>
                                        )}
                                    </div>

                                    <h2>
                                        {supplier.business_name ||
                                            'Unnamed Business'}
                                    </h2>

                                    <p className="supplier-description">
                                        {supplier.business_description ||
                                            'No business description available.'}
                                    </p>

                                    <div className="supplier-location">
                                        <span className="supplier-location-icon">
                                            ⌖
                                        </span>

                                        <div>
                                            <span className="supplier-location-label">
                                                Business location
                                            </span>

                                            <strong>
                                                {supplier.location ||
                                                    'Location not provided'}
                                            </strong>
                                        </div>
                                    </div>
                                </article>
                            ))}

                        </section>
                    )}

                {/* PUBLIC VISITOR CALL TO ACTION */}
                {!isAuthenticated && (
                    <section
                        style={{
                            marginTop: '40px',
                            padding: '28px',
                            borderRadius: '14px',
                            background: '#e7efd9',
                            textAlign: 'center',
                        }}
                    >
                        <h2 style={{ color: '#18352b', marginBottom: '10px' }}>
                            Are you a supplier or a trader?
                        </h2>

                        <p style={{ color: '#536b4e', marginBottom: '18px' }}>
                            Join TradePamoja to connect with wholesale
                            businesses and participate in collective
                            purchasing opportunities.
                        </p>

                        <Link
                            to="/register"
                            style={{
                                display: 'inline-block',
                                padding: '12px 22px',
                                borderRadius: '8px',
                                background: '#234b36',
                                color: '#fff',
                                fontWeight: '700',
                            }}
                        >
                            Get Started
                        </Link>
                    </section>
                )}

            </main>
        </div>
    );
}

export default Suppliers;
