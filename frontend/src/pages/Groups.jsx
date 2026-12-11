
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import Brand from '../components/Brand';
import './Groups.css';

function Groups() {
    const { user, isAuthenticated } = useAuth();
    const navigate = useNavigate();

    const [groups, setGroups] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    const [searchTerm, setSearchTerm] = useState('');
    const [fulfilmentFilter, setFulfilmentFilter] = useState('ALL');
    const [sortOrder, setSortOrder] = useState('CLOSING_SOON');

    const [selectedGroup, setSelectedGroup] = useState(null);
    const [selectedItems, setSelectedItems] = useState({});
    const [joining, setJoining] = useState(false);
    const [joinError, setJoinError] = useState('');
    const [successMessage, setSuccessMessage] = useState('');

    const fetchGroups = useCallback(async () => {
        setLoading(true);
        setError('');

        try {
            const response = await api.get('groups/');

            const data = Array.isArray(response.data)
                ? response.data
                : response.data?.results || [];

            setGroups(data);
        } catch (err) {
            console.error('Groups fetching error:', err);
            setError('Unable to load purchasing groups. Please try again.');
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchGroups();
    }, [fetchGroups]);

    const formatPrice = (price) =>
        Number(price || 0).toLocaleString('en-KE', {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
        });

    const formatDate = (date) => {
        if (!date) return 'Not specified';

        const parsedDate = new Date(date);

        if (Number.isNaN(parsedDate.getTime())) {
            return 'Not specified';
        }

        return parsedDate.toLocaleString('en-KE', {
            dateStyle: 'medium',
            timeStyle: 'short',
        });
    };

    const filteredGroups = useMemo(() => {
        const query = searchTerm.trim().toLowerCase();

        let result = groups.filter((group) => {
            const searchableContent = [
                group.title,
                group.description,
                group.supplier_name,
                group.delivery_location,
                group.creator_username,
                ...(group.group_products || []).map((item) =>
                    item.product_name
                ),
            ]
                .filter(Boolean)
                .join(' ')
                .toLowerCase();

            const matchesSearch =
                !query || searchableContent.includes(query);

            const matchesFulfilment =
                fulfilmentFilter === 'ALL' ||
                group.fulfilment_method === fulfilmentFilter;

            return matchesSearch && matchesFulfilment;
        });

        result = [...result].sort((a, b) => {
            const dateA = new Date(a.closing_date).getTime();
            const dateB = new Date(b.closing_date).getTime();

            const safeDateA = Number.isNaN(dateA)
                ? Number.MAX_SAFE_INTEGER
                : dateA;

            const safeDateB = Number.isNaN(dateB)
                ? Number.MAX_SAFE_INTEGER
                : dateB;

            return sortOrder === 'CLOSING_LATEST'
                ? safeDateB - safeDateA
                : safeDateA - safeDateB;
        });

        return result;
    }, [groups, searchTerm, fulfilmentFilter, sortOrder]);

    const openJoinModal = (group) => {
        if (!isAuthenticated) {
            navigate('/login', {
                state: { from: '/groups' },
            });
            return;
        }

        if (user?.role !== 'TRADER') {
            setSuccessMessage('');
            setJoinError(
                'Only registered traders can join purchasing groups.'
            );
            return;
        }

        if (!group.group_products?.length) {
            setJoinError('This group currently has no available products.');
            return;
        }

        setSelectedGroup(group);
        setSelectedItems({});
        setJoinError('');
        setSuccessMessage('');
    };

    const closeJoinModal = () => {
        if (joining) return;

        setSelectedGroup(null);
        setSelectedItems({});
        setJoinError('');
    };

    const toggleProduct = (item) => {
        setSelectedItems((previous) => {
            const updated = { ...previous };

            if (updated[item.id]) {
                delete updated[item.id];
            } else {
                updated[item.id] = {
                    quantity: Number(item.minimum_order_quantity),
                };
            }

            return updated;
        });

        setJoinError('');
    };

    const updateQuantity = (item, quantity) => {
        setSelectedItems((previous) => ({
            ...previous,
            [item.id]: {
                ...previous[item.id],
                quantity,
            },
        }));

        setJoinError('');
    };

    const selectedProducts = selectedGroup
        ? selectedGroup.group_products.filter(
            (item) => Boolean(selectedItems[item.id])
        )
        : [];

    const estimatedTotal = selectedProducts.reduce((total, item) => {
        const quantity =
            Number(selectedItems[item.id]?.quantity) || 0;

        return total + quantity * Number(item.unit_price);
    }, 0);

    const submitJoinRequest = async (event) => {
        event.preventDefault();

        if (!selectedGroup) return;

        if (!isAuthenticated || user?.role !== 'TRADER') {
            setJoinError(
                'You must be logged in as a trader to join this group.'
            );
            return;
        }

        if (selectedProducts.length === 0) {
            setJoinError('Please select at least one product.');
            return;
        }

        for (const item of selectedProducts) {
            const quantity = Number(selectedItems[item.id]?.quantity);

            if (
                !Number.isInteger(quantity) ||
                quantity < Number(item.minimum_order_quantity)
            ) {
                setJoinError(
                    `Enter a valid quantity for ${item.product_name}. Minimum: ${item.minimum_order_quantity}.`
                );
                return;
            }
        }

        const payload = {
            purchasing_group: selectedGroup.id,
            items: selectedProducts.map((item) => ({
                group_product: item.id,
                quantity: Number(selectedItems[item.id].quantity),
            })),
        };

        setJoining(true);
        setJoinError('');

        try {
            await api.post('memberships/', payload);

            setSuccessMessage(
                `Successfully joined "${selectedGroup.title}". Your selected products have been added.`
            );

            setSelectedGroup(null);
            setSelectedItems({});

            await fetchGroups();
        } catch (err) {
            console.error('Group joining error:', err);

            const responseData = err.response?.data;

            let message = 'Unable to join this group. Please try again.';

            if (typeof responseData === 'string') {
                message = responseData;
            } else if (responseData?.detail) {
                message = responseData.detail;
            } else if (responseData?.items) {
                message = Array.isArray(responseData.items)
                    ? responseData.items.join(' ')
                    : String(responseData.items);
            } else if (responseData?.purchasing_group) {
                message = Array.isArray(responseData.purchasing_group)
                    ? responseData.purchasing_group.join(' ')
                    : String(responseData.purchasing_group);
            } else if (responseData) {
                message = Object.entries(responseData)
                    .map(([key, value]) => {
                        const detail = Array.isArray(value)
                            ? value.join(' ')
                            : String(value);

                        return `${key}: ${detail}`;
                    })
                    .join(' ');
            }

            setJoinError(message);
        } finally {
            setJoining(false);
        }
    };

    if (loading) {
        return (
            <div className="groups-state">
                <div className="groups-spinner"></div>
                <p>Loading purchasing groups...</p>
            </div>
        );
    }

    if (error) {
        return (
            <div className="groups-state groups-error">
                <h3>Unable to load groups</h3>
                <p>{error}</p>
                <button type="button" onClick={fetchGroups}>
                    Try Again
                </button>
            </div>
        );
    }

    return (
        <div className="groups-page">

            <header className="groups-header">
                <Brand
                    to={
                        user?.role === 'SUPPLIER'
                            ? '/supplier-dashboard'
                            : '/dashboard'
                    }
                />

                <nav className="groups-nav">
                    <Link
                        to={
                            user?.role === 'SUPPLIER'
                                ? '/supplier-dashboard'
                                : '/dashboard'
                        }
                    >
                        Dashboard
                    </Link>

                    <Link to="/products">Explore Products</Link>

                    <Link to="/suppliers">Suppliers</Link>

                    <Link to="/groups" className="active">
                        Purchasing Groups
                    </Link>

                    {user?.role === 'TRADER' && (
                        <>
                            <Link to="/my-groups">My Groups</Link>
                            <Link to="/my-orders">My Orders</Link>
                        </>
                    )}

                    {user?.role === 'SUPPLIER' && (
                        <Link to="/supplier-orders">
                            Incoming Orders
                        </Link>
                    )}
                </nav>
            </header>

            <main className="groups-container">

                <section className="groups-intro">
                    <div className="groups-intro-content">
                        <span className="groups-eyebrow">
                            COLLECTIVE BUYING
                        </span>

                        <h1>Explore Purchasing Groups</h1>

                        <p>
                            {user?.role === 'SUPPLIER'
                                ? 'Discover purchasing groups, monitor collective demand for your products, and identify new wholesale business opportunities.'
                                : 'Join other traders, combine your purchasing power, and access better wholesale buying opportunities.'}
                        </p>
                    </div>

                    <div className="groups-intro-actions">
                        <div className="groups-count">
                            <strong>{groups.length}</strong>
                            <span>Open Groups</span>
                        </div>

                        {isAuthenticated &&
                            ['TRADER', 'SUPPLIER'].includes(user?.role) && (
                                <Link
                                    to="/create-group"
                                    className="groups-create-btn"
                                >
                                    <span>+</span>
                                    Create Group
                                </Link>
                            )}
                    </div>
                </section>

                {successMessage && (
                    <div className="groups-success-message" role="status">
                        <span>{successMessage}</span>
                        <button
                            type="button"
                            onClick={() => setSuccessMessage('')}
                            aria-label="Dismiss message"
                        >
                            ×
                        </button>
                    </div>
                )}

                {joinError && !selectedGroup && (
                    <div className="groups-error-message" role="alert">
                        <span>{joinError}</span>
                        <button
                            type="button"
                            onClick={() => setJoinError('')}
                            aria-label="Dismiss message"
                        >
                            ×
                        </button>
                    </div>
                )}

                {groups.length > 0 && (
                    <section className="groups-toolbar">
                        <div className="groups-search">
                            <span className="groups-search-icon">⌕</span>

                            <input
                                type="search"
                                value={searchTerm}
                                onChange={(event) =>
                                    setSearchTerm(event.target.value)
                                }
                                placeholder="Search groups, suppliers, products or locations..."
                                aria-label="Search purchasing groups"
                            />

                            {searchTerm && (
                                <button
                                    type="button"
                                    onClick={() => setSearchTerm('')}
                                    aria-label="Clear search"
                                >
                                    ×
                                </button>
                            )}
                        </div>

                        <div className="groups-filters">
                            <label>
                                <span>Fulfilment</span>
                                <select
                                    value={fulfilmentFilter}
                                    onChange={(event) =>
                                        setFulfilmentFilter(event.target.value)
                                    }
                                >
                                    <option value="ALL">All methods</option>
                                    <option value="DELIVERY">Delivery</option>
                                    <option value="COLLECTION">Collection</option>
                                </select>
                            </label>

                            <label>
                                <span>Sort by</span>
                                <select
                                    value={sortOrder}
                                    onChange={(event) =>
                                        setSortOrder(event.target.value)
                                    }
                                >
                                    <option value="CLOSING_SOON">
                                        Closing soon
                                    </option>
                                    <option value="CLOSING_LATEST">
                                        Closing latest
                                    </option>
                                </select>
                            </label>
                        </div>

                        <p className="groups-results-count">
                            Showing <strong>{filteredGroups.length}</strong>{' '}
                            of <strong>{groups.length}</strong> groups
                        </p>
                    </section>
                )}

                {groups.length === 0 ? (
                    <div className="groups-empty">
                        <div className="groups-empty-icon">◎</div>
                        <h3>No open purchasing groups</h3>
                        <p>
                            There are currently no open groups available.
                            Please check again later.
                        </p>
                        <Link to="/products" className="groups-primary-btn">
                            Explore Products
                        </Link>
                    </div>
                ) : filteredGroups.length === 0 ? (
                    <div className="groups-empty">
                        <div className="groups-empty-icon">⌕</div>
                        <h3>No matching groups found</h3>
                        <p>
                            Try changing your search term or fulfilment filter
                            to find available groups.
                        </p>
                        <button
                            type="button"
                            className="groups-primary-btn"
                            onClick={() => {
                                setSearchTerm('');
                                setFulfilmentFilter('ALL');
                                setSortOrder('CLOSING_SOON');
                            }}
                        >
                            Clear Filters
                        </button>
                    </div>
                ) : (
                    <section className="groups-grid">
                        {filteredGroups.map((group) => (
                            <article className="group-card" key={group.id}>
                                <div className="group-card-top">
                                    <span className="group-status">
                                        {group.status}
                                    </span>

                                    <span className="group-id">
                                        GROUP #{group.id}
                                    </span>
                                </div>

                                <h2>{group.title}</h2>

                                <p className="group-description">
                                    {group.description ||
                                        'Join this collective purchase and save through bulk buying.'}
                                </p>

                                <div className="group-supplier">
                                    <span className="group-info-label">
                                        SUPPLIER
                                    </span>
                                    <strong>{group.supplier_name}</strong>
                                </div>

                                <div className="group-products-heading">
                                    <h3>Products in this group</h3>
                                    <span>
                                        {group.group_products?.length || 0} products
                                    </span>
                                </div>

                                <div className="group-products-list">
                                    {(group.group_products || []).map((item) => {
                                        const target = Number(item.target_quantity);
                                        const collected = Number(item.total_quantity);

                                        const progress = target > 0
                                            ? Math.min(
                                                (collected / target) * 100,
                                                100
                                            )
                                            : 0;

                                        return (
                                            <div
                                                className="group-product"
                                                key={item.id}
                                            >
                                                <div className="group-product-top">
                                                    <div>
                                                        <h4>{item.product_name}</h4>
                                                        <span>{item.product_unit}</span>
                                                    </div>

                                                    <strong>
                                                        KES {formatPrice(item.unit_price)}
                                                    </strong>
                                                </div>

                                                <div className="group-quantity">
                                                    <span>Quantity collected</span>
                                                    <strong>
                                                        {item.total_quantity} / {item.target_quantity}
                                                    </strong>
                                                </div>

                                                <div
                                                    className="group-progress"
                                                    role="progressbar"
                                                    aria-valuenow={Math.round(progress)}
                                                    aria-valuemin="0"
                                                    aria-valuemax="100"
                                                    aria-label={`${item.product_name} target progress`}
                                                >
                                                    <div
                                                        className="group-progress-fill"
                                                        style={{
                                                            width: `${progress}%`,
                                                        }}
                                                    ></div>
                                                </div>

                                                <div className="group-product-bottom">
                                                    <span>
                                                        {progress.toFixed(1)}% reached
                                                    </span>

                                                    <span>
                                                        Minimum: {item.minimum_order_quantity}
                                                    </span>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>

                                <div className="group-details">
                                    <div>
                                        <span>FULFILMENT</span>
                                        <strong>
                                            {group.fulfilment_method === 'COLLECTION'
                                                ? 'Collection'
                                                : 'Delivery'}
                                        </strong>
                                    </div>

                                    <div>
                                        <span>LOCATION</span>
                                        <strong>
                                            {group.delivery_location || 'Not specified'}
                                        </strong>
                                    </div>

                                    <div>
                                        <span>CLOSING DATE</span>
                                        <strong>{formatDate(group.closing_date)}</strong>
                                    </div>
                                </div>

                                <div className="group-card-footer">
                                    <span>
                                        Created by {group.creator_username}
                                    </span>

                                    <button
                                        type="button"
                                        className="group-join-btn"
                                        onClick={() => openJoinModal(group)}
                                    >
                                        Join Group
                                    </button>
                                </div>
                            </article>
                        ))}
                    </section>
                )}
            </main>

            {selectedGroup && (
                <div
                    className="join-modal-overlay"
                    onClick={closeJoinModal}
                >
                    <section
                        className="join-modal"
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="join-modal-title"
                        onClick={(event) => event.stopPropagation()}
                    >
                        <div className="join-modal-header">
                            <div>
                                <span className="groups-eyebrow">
                                    GROUP #{selectedGroup.id}
                                </span>
                                <h2 id="join-modal-title">
                                    Join Purchasing Group
                                </h2>
                                <p>{selectedGroup.title}</p>
                            </div>

                            <button
                                type="button"
                                className="join-modal-close"
                                onClick={closeJoinModal}
                                disabled={joining}
                                aria-label="Close modal"
                            >
                                ×
                            </button>
                        </div>

                        <form onSubmit={submitJoinRequest}>
                            <p className="join-modal-instruction">
                                Select the products you want and enter your
                                required quantities.
                            </p>

                            <div className="join-product-list">
                                {selectedGroup.group_products.map((item) => {
                                    const selected = Boolean(selectedItems[item.id]);

                                    const quantity = selected
                                        ? Number(selectedItems[item.id].quantity) || 0
                                        : 0;

                                    return (
                                        <div
                                            className={`join-product-option ${
                                                selected ? 'selected' : ''
                                            }`}
                                            key={item.id}
                                        >
                                            <label className="join-product-select">
                                                <input
                                                    type="checkbox"
                                                    checked={selected}
                                                    onChange={() => toggleProduct(item)}
                                                    disabled={joining}
                                                />

                                                <span>
                                                    <strong>{item.product_name}</strong>
                                                    <small>
                                                        {item.product_unit} · KES{' '}
                                                        {formatPrice(item.unit_price)} each
                                                    </small>
                                                    <small>
                                                        Minimum quantity:{' '}
                                                        {item.minimum_order_quantity}
                                                    </small>
                                                </span>
                                            </label>

                                            {selected && (
                                                <div className="join-quantity-control">
                                                    <label>
                                                        Quantity
                                                        <input
                                                            type="number"
                                                            min={item.minimum_order_quantity}
                                                            step="1"
                                                            value={selectedItems[item.id].quantity}
                                                            onChange={(event) =>
                                                                updateQuantity(
                                                                    item,
                                                                    event.target.value
                                                                )
                                                            }
                                                            disabled={joining}
                                                        />
                                                    </label>

                                                    <strong>
                                                        KES {formatPrice(
                                                        quantity * Number(item.unit_price)
                                                    )}
                                                    </strong>
                                                </div>
                                            )}
                                        </div>
                                    );
                                })}
                            </div>

                            <div className="join-total">
                                <span>
                                    Estimated total ({selectedProducts.length} products)
                                </span>
                                <strong>
                                    KES {formatPrice(estimatedTotal)}
                                </strong>
                            </div>

                            {joinError && (
                                <div className="groups-error-message" role="alert">
                                    {joinError}
                                </div>
                            )}

                            <div className="join-modal-actions">
                                <button
                                    type="button"
                                    className="join-cancel-btn"
                                    onClick={closeJoinModal}
                                    disabled={joining}
                                >
                                    Cancel
                                </button>

                                <button
                                    type="submit"
                                    className="group-join-btn"
                                    disabled={joining || selectedProducts.length === 0}
                                >
                                    {joining ? 'Joining...' : 'Confirm & Join'}
                                </button>
                            </div>
                        </form>
                    </section>
                </div>
            )}
        </div>
    );
}

export default Groups;
