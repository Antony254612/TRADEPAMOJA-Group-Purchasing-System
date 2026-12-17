
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';

import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import Brand from '../components/Brand';
import './MyGroups.css';

function formatPrice(value) {
    return `KES ${Number(value || 0).toLocaleString('en-KE', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    })}`;
}

function formatDate(value) {
    if (!value) return 'Not specified';

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
        return 'Not specified';
    }

    return date.toLocaleString('en-KE', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
    });
}

function getFulfilmentLabel(value) {
    if (value === 'DELIVERY') return 'Delivery';
    if (value === 'COLLECTION') return 'Collection';

    return value || 'Not specified';
}

function getStatusClass(value) {
    return String(value || 'UNKNOWN')
        .toLowerCase()
        .replace(/[^a-z0-9-]/g, '');
}

function MyGroups() {
    const { user } = useAuth();

    const [memberships, setMemberships] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [closingGroupId, setClosingGroupId] = useState(null);
    const [closeError, setCloseError] = useState('');
    const [successMessage, setSuccessMessage] = useState('');
    const [generatedOrder, setGeneratedOrder] = useState(null);

    const fetchMemberships = useCallback(async () => {
        try {
            setLoading(true);
            setError('');

            const response = await api.get('memberships/');
            const data = response.data;

            const results = Array.isArray(data)
                ? data
                : Array.isArray(data?.results)
                    ? data.results
                    : [];

            setMemberships(results);
        } catch (err) {
            console.error('Failed to load purchasing groups:', err);

            setError(
                err.response?.data?.detail ||
                'Unable to load your purchasing groups. Please try again.'
            );
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchMemberships();
    }, [fetchMemberships]);

    const calculateTotal = (items = []) => {
        return items.reduce((total, item) => {
            return total + Number(item.subtotal || 0);
        }, 0);
    };

    const handleCloseGroup = async (membership) => {
        const groupId = membership.purchasing_group;
        const groupTitle =
            membership.purchasing_group_title || 'this group';

        const confirmed = window.confirm(
            `Are you sure you want to close "${groupTitle}"?\n\n` +
            'This will close the purchasing group and generate a supplier ' +
            "order from the active members' selected products. " +
            'This action cannot be undone.'
        );

        if (!confirmed) return;

        try {
            setClosingGroupId(groupId);
            setCloseError('');
            setSuccessMessage('');
            setGeneratedOrder(null);

            const response = await api.post(`groups/${groupId}/close/`);
            const result = response.data;

            if (result.order_created && result.order_id) {
                setGeneratedOrder({
                    id: result.order_id,
                    status: result.order_status || 'PENDING',
                    total: result.total_amount,
                    groupTitle,
                });

                setSuccessMessage(
                    result.message ||
                    'The purchasing group was closed and its supplier order was generated.'
                );
            } else {
                setSuccessMessage(
                    (result.message ||
                        'The purchasing group was closed successfully.') +
                    ' However, no supplier order was generated because there were no eligible product selections.'
                );
            }

            await fetchMemberships();
        } catch (err) {
            console.error('Failed to close purchasing group:', err);

            const responseData = err.response?.data;

            setCloseError(
                responseData?.detail ||
                responseData?.error ||
                'Unable to close this group. Please try again.'
            );
        } finally {
            setClosingGroupId(null);
        }
    };

    const totalGroups = memberships.length;

    const totalContribution = memberships.reduce(
        (total, membership) => {
            return total + calculateTotal(
                membership.selected_items || []
            );
        },
        0
    );

    const totalSelectedProducts = memberships.reduce(
        (total, membership) => {
            const items = Array.isArray(membership.selected_items)
                ? membership.selected_items
                : [];

            return total + items.length;
        },
        0
    );

    return (
        <div className="my-groups-page">
            <header className="my-groups-header">
                <Brand to="/dashboard" />

                <nav
                    className="my-groups-nav"
                    aria-label="Main navigation"
                >
                    <Link to="/dashboard">Dashboard</Link>
                    <Link to="/products">Explore Products</Link>
                    <Link to="/suppliers">Suppliers</Link>
                    <Link to="/groups">Purchasing Groups</Link>

                    <Link
                        to="/my-groups"
                        className="active"
                        aria-current="page"
                    >
                        My Groups
                    </Link>

                    <Link to="/my-orders">My Orders</Link>
                </nav>
            </header>

            <main className="my-groups-main">
                {/* Page introduction */}
                <section className="my-groups-intro">
                    <div className="my-groups-intro-content">
                        <p className="my-groups-eyebrow">
                            TRADER ACCOUNT
                        </p>

                        <h1>My Purchasing Groups</h1>

                        <p>
                            Keep track of the purchasing groups you have
                            joined, your selected products and estimated
                            contributions.
                        </p>
                    </div>

                    <Link
                        to="/groups"
                        className="browse-groups-btn"
                    >
                        Explore Groups
                    </Link>
                </section>

                {/* Successful group closure */}
                {successMessage && (
                    <div
                        className="group-action-success"
                        role="status"
                    >
                        <strong>Group closed successfully</strong>

                        <p>{successMessage}</p>

                        {generatedOrder && (
                            <div className="generated-order-confirmation">
                                <h3>
                                    Supplier order generated successfully
                                </h3>

                                <div>
                                    <span>Order Number</span>
                                    <strong>
                                        #{generatedOrder.id}
                                    </strong>
                                </div>

                                <div>
                                    <span>Order Status</span>
                                    <strong>
                                        {generatedOrder.status}
                                    </strong>
                                </div>

                                <div>
                                    <span>Order Total</span>
                                    <strong>
                                        {formatPrice(generatedOrder.total)}
                                    </strong>
                                </div>

                                <p>
                                    Your supplier can now review and approve
                                    this order from the Incoming Orders page.
                                </p>
                            </div>
                        )}
                    </div>
                )}

                {/* Group closure error */}
                {closeError && (
                    <div
                        className="group-action-error"
                        role="alert"
                    >
                        <strong>Could not close group</strong>
                        <p>{closeError}</p>
                    </div>
                )}

                {/* Membership overview */}
                {!loading && !error && (
                    <section className="my-groups-summary">
                        <div className="my-summary-card">
                            <div className="summary-icon">
                                <span aria-hidden="true">◉</span>
                            </div>

                            <div className="summary-content">
                                <p>Groups Joined</p>
                                <h2>{totalGroups}</h2>
                            </div>
                        </div>

                        <div className="my-summary-card">
                            <div className="summary-icon summary-products-icon">
                                <span aria-hidden="true">▦</span>
                            </div>

                            <div className="summary-content">
                                <p>Selected Products</p>
                                <h2>{totalSelectedProducts}</h2>
                            </div>
                        </div>

                        <div className="my-summary-card">
                            <div className="summary-icon summary-money-icon">
                                KES
                            </div>

                            <div className="summary-content">
                                <p>Estimated Contributions</p>
                                <h2>{formatPrice(totalContribution)}</h2>
                            </div>
                        </div>
                    </section>
                )}

                {/* Loading state */}
                {loading && (
                    <div className="my-groups-message">
                        <div className="my-groups-spinner"></div>
                        <p>Loading your purchasing groups...</p>
                    </div>
                )}

                {/* Loading error */}
                {!loading && error && (
                    <div
                        className="my-groups-error"
                        role="alert"
                    >
                        <div>
                            <h3>Unable to load your groups</h3>
                            <p>{error}</p>
                        </div>

                        <button
                            type="button"
                            onClick={fetchMemberships}
                        >
                            Try Again
                        </button>
                    </div>
                )}

                {/* Empty state */}
                {!loading && !error && memberships.length === 0 && (
                    <div className="my-groups-empty">
                        <div
                            className="empty-group-icon"
                            aria-hidden="true"
                        >
                            🛒
                        </div>

                        <h2>You haven't joined any groups yet</h2>

                        <p>
                            Explore available purchasing groups and join
                            other traders to access better wholesale prices.
                        </p>

                        <Link
                            to="/groups"
                            className="browse-groups-btn"
                        >
                            Find Purchasing Groups
                        </Link>
                    </div>
                )}

                {/* Membership list */}
                {!loading && !error && memberships.length > 0 && (
                    <section className="my-groups-list">
                        <div className="my-groups-section-heading">
                            <div>
                                <h2>Your Groups</h2>

                                <p>
                                    Details of your current purchasing
                                    group memberships.
                                </p>
                            </div>

                            <span>
                                {totalGroups}{' '}
                                {totalGroups === 1 ? 'Group' : 'Groups'}
                            </span>
                        </div>

                        {memberships.map((membership) => {
                            const items = Array.isArray(
                                membership.selected_items
                            )
                                ? membership.selected_items
                                : [];

                            const contribution = calculateTotal(items);

                            const status = String(
                                membership.status || 'UNKNOWN'
                            ).toUpperCase();

                            const groupStatus = String(
                                membership.group_status || 'UNKNOWN'
                            ).toUpperCase();

                            const currentUserId = Number(user?.id);

                            const creatorId = Number(
                                membership.group_creator_id
                            );

                            const supplierOwnerId = Number(
                                membership.group_supplier_owner_id
                            );

                            const isGroupCreator =
                                Number.isFinite(currentUserId) &&
                                currentUserId > 0 &&
                                currentUserId === creatorId;

                            const isSupplierOwner =
                                Number.isFinite(currentUserId) &&
                                currentUserId > 0 &&
                                currentUserId === supplierOwnerId;

                            const canCloseGroup =
                                groupStatus === 'OPEN' &&
                                (isGroupCreator || isSupplierOwner);

                            const isClosing =
                                String(closingGroupId) ===
                                String(membership.purchasing_group);

                            return (
                                <article
                                    className="my-membership-card"
                                    key={membership.id}
                                >
                                    {/* Group heading */}
                                    <div className="membership-card-header">
                                        <div className="membership-heading-content">
                                            <span className="membership-id">
                                                GROUP #{membership.purchasing_group}
                                            </span>

                                            <h3>
                                                {membership.purchasing_group_title ||
                                                    'Purchasing Group'}
                                            </h3>

                                            <p>
                                                Joined on{' '}
                                                {formatDate(membership.joined_at)}
                                            </p>
                                        </div>

                                        <div className="membership-statuses">
                                            <span
                                                className={`membership-status ${getStatusClass(status)}`}
                                            >
                                                Membership: {status}
                                            </span>

                                            <span
                                                className={`group-status-badge ${getStatusClass(groupStatus)}`}
                                            >
                                                Group: {groupStatus}
                                            </span>
                                        </div>
                                    </div>

                                    {/* Group details */}
                                    <div className="membership-details">
                                        <div>
                                            <span>Fulfilment Method</span>
                                            <strong>
                                                {getFulfilmentLabel(
                                                    membership.fulfilment_method
                                                )}
                                            </strong>
                                        </div>

                                        <div>
                                            <span>Location</span>
                                            <strong>
                                                {membership.delivery_location ||
                                                    'Not specified'}
                                            </strong>
                                        </div>

                                        <div>
                                            <span>Group Closing Date</span>
                                            <strong>
                                                {formatDate(membership.closing_date)}
                                            </strong>
                                        </div>
                                    </div>

                                    {/* Selected products */}
                                    <div className="membership-products">
                                        <div className="membership-products-heading">
                                            <h4>My Selected Products</h4>

                                            <span>
                                                {items.length}{' '}
                                                {items.length === 1
                                                    ? 'Product'
                                                    : 'Products'}
                                            </span>
                                        </div>

                                        {items.length > 0 ? (
                                            <div className="membership-products-table">
                                                <div className="membership-product-row membership-product-heading">
                                                    <span>Product</span>
                                                    <span>Quantity</span>
                                                    <span>Unit Price</span>
                                                    <span>Subtotal</span>
                                                </div>

                                                {items.map((item) => (
                                                    <div
                                                        className="membership-product-row"
                                                        key={item.id}
                                                    >
                                                        <div className="membership-product-name">
                                                            <strong>
                                                                {item.product_name}
                                                            </strong>

                                                            <small>
                                                                {item.product_unit}
                                                            </small>
                                                        </div>

                                                        <span>
                                                            {item.quantity}
                                                        </span>

                                                        <span>
                                                            {formatPrice(item.unit_price)}
                                                        </span>

                                                        <strong className="product-subtotal">
                                                            {formatPrice(item.subtotal)}
                                                        </strong>
                                                    </div>
                                                ))}
                                            </div>
                                        ) : (
                                            <p className="no-selected-products">
                                                No selected products are available
                                                for this membership.
                                            </p>
                                        )}
                                    </div>

                                    {/* Contribution total */}
                                    <div className="membership-total">
                                        <div>
                                            <span>
                                                Estimated Contribution
                                            </span>

                                            <small>
                                                Based on your selected quantities
                                                and group unit prices.
                                            </small>
                                        </div>

                                        <strong>
                                            {formatPrice(contribution)}
                                        </strong>
                                    </div>

                                    {/* Group closure controls */}
                                    {canCloseGroup && (
                                        <div className="close-group-area">
                                            <div className="close-group-information">
                                                <strong>
                                                    Ready to close this group?
                                                </strong>

                                                <p>
                                                    Closing the group will generate
                                                    an order from the active members'
                                                    selected products.
                                                </p>
                                            </div>

                                            <button
                                                type="button"
                                                className="close-group-btn"
                                                onClick={() =>
                                                    handleCloseGroup(membership)
                                                }
                                                disabled={
                                                    isClosing ||
                                                    closingGroupId !== null
                                                }
                                            >
                                                {isClosing
                                                    ? 'Generating Order...'
                                                    : 'Close Group & Generate Order'}
                                            </button>
                                        </div>
                                    )}
                                </article>
                            );
                        })}
                    </section>
                )}
            </main>
        </div>
    );
}

export default MyGroups;
