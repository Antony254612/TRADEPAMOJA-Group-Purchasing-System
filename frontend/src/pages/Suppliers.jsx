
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

    const verifiedCount = useMemo(
        () => suppliers.filter((supplier) => supplier.is_verified).length,
        [suppliers]
    );

    const locationCount = useMemo(() => {
        const locations = suppliers
            .map((supplier) => supplier.location?.trim().toLowerCase())
            .filter(Boolean);

        return new Set(locations).size;
    }, [suppliers]);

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
                                className="suppliers-logout-button"
                                onClick={handleLogout}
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

                            <Link
                                to="/register"
                                className="suppliers-get-started"
                            >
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

                    <h1>
                        Discover Verified Suppliers
                    </h1>

                    <p>
                        Connect with wholesale suppliers and discover
                        businesses offering products for collective
                        purchasing. Find reliable partners for your
                        trading needs.
                    </p>
                </section>

                {/* SUPPLIER OVERVIEW */}
                {!loading && !error && suppliers.length > 0 && (
                    <section className="suppliers-overview">

                        <div className="suppliers-overview-item">
                            <span className="suppliers-overview-number">
                                {suppliers.length}
                            </span>

                            <span className="suppliers-overview-label">
                                Registered suppliers
                            </span>
                        </div>

                        <div className="suppliers-overview-item">
                            <span className="suppliers-overview-number">
                                {verifiedCount}
                            </span>

                            <span className="suppliers-overview-label">
                                Verified suppliers
                            </span>
                        </div>

                        <div className="suppliers-overview-item">
                            <span className="suppliers-overview-number">
                                {locationCount}
                            </span>

                            <span className="suppliers-overview-label">
                                Business locations
                            </span>
                        </div>

                    </section>
                )}

                {/* SEARCH AND RESULTS */}
                {!loading && !error && suppliers.length > 0 && (
                    <section className="suppliers-discovery">

                        <div className="suppliers-discovery-heading">
                            <div>
                                <span className="suppliers-eyebrow">
                                    Supplier directory
                                </span>

                                <h2>
                                    Find your business partner
                                </h2>
                            </div>

                            <span className="suppliers-directory-count">
                                {filteredSuppliers.length} found
                            </span>
                        </div>

                        <div className="suppliers-toolbar">
                            <div className="suppliers-search">
                                <span
                                    className="suppliers-search-icon"
                                    aria-hidden="true"
                                >
                                    ⌕
                                </span>

                                <input
                                    type="search"
                                    placeholder="Search by business name, description or location..."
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
                        </div>

                        <p className="suppliers-results-count">
                            Showing{' '}
                            <strong>{filteredSuppliers.length}</strong>{' '}
                            of{' '}
                            <strong>{suppliers.length}</strong>{' '}
                            suppliers
                        </p>

                    </section>
                )}

                {/* LOADING */}
                {loading && (
                    <div className="suppliers-message">
                        <div className="suppliers-spinner"></div>

                        <h3>
                            Loading suppliers
                        </h3>

                        <p>
                            Please wait while we find verified suppliers.
                        </p>
                    </div>
                )}

                {/* ERROR */}
                {!loading && error && (
                    <div className="suppliers-message suppliers-error">
                        <div className="suppliers-message-icon">
                            !
                        </div>

                        <h3>
                            Unable to load suppliers
                        </h3>

                        <p>
                            {error}
                        </p>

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
                        <div className="suppliers-message-icon">
                            ▦
                        </div>

                        <h3>
                            No verified suppliers available
                        </h3>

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
                            <div className="suppliers-message-icon">
                                ⌕
                            </div>

                            <h3>
                                No matching suppliers found
                            </h3>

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
                                            ▦
                                        </div>

                                        {supplier.is_verified ? (
                                            <span className="supplier-verified">
                                                <span className="supplier-verified-dot"></span>
                                                Verified Supplier
                                            </span>
                                        ) : (
                                            <span className="supplier-unverified">
                                                Verification pending
                                            </span>
                                        )}

                                    </div>

                                    <div className="supplier-card-content">

                                        <span className="supplier-card-eyebrow">
                                            WHOLESALE BUSINESS
                                        </span>

                                        <h2>
                                            {supplier.business_name ||
                                                'Unnamed Business'}
                                        </h2>

                                        <p className="supplier-description">
                                            {supplier.business_description ||
                                                'No business description available.'}
                                        </p>

                                    </div>

                                    <div className="supplier-location">

                                        <span
                                            className="supplier-location-icon"
                                            aria-hidden="true"
                                        >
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

                                    <div className="supplier-card-footer">
                                        <span>
                                            {supplier.is_verified
                                                ? 'Verified business partner'
                                                : 'Supplier profile'}
                                        </span>

                                        <span className="supplier-card-footer-mark">
                                            TradePamoja
                                        </span>
                                    </div>

                                </article>
                            ))}

                        </section>
                    )}

                {/* PUBLIC VISITOR CALL TO ACTION */}
                {!isAuthenticated && (
                    <section className="suppliers-visitor-cta">

                        <span className="suppliers-eyebrow">
                            Grow together
                        </span>

                        <h2>
                            Are you a supplier or a trader?
                        </h2>

                        <p>
                            Join TradePamoja to connect with wholesale
                            businesses and participate in collective
                            purchasing opportunities.
                        </p>

                        <Link to="/register">
                            Get Started
                        </Link>

                    </section>
                )}

            </main>
        </div>
    );
}

export default Suppliers;
