
import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import Brand from '../components/Brand';
import './CreateGroup.css';

function CreateGroup() {
    const { user } = useAuth();
    const navigate = useNavigate();

    const isSupplier = user?.role === 'SUPPLIER';

    const [suppliers, setSuppliers] = useState([]);
    const [supplierId, setSupplierId] = useState('');
    const [supplierLoading, setSupplierLoading] = useState(true);

    const [products, setProducts] = useState([]);
    const [productsLoading, setProductsLoading] = useState(false);

    const [title, setTitle] = useState('');
    const [description, setDescription] = useState('');
    const [fulfilmentMethod, setFulfilmentMethod] = useState('DELIVERY');
    const [deliveryLocation, setDeliveryLocation] = useState('');
    const [closingDate, setClosingDate] = useState('');

    const [items, setItems] = useState([
        { product: '', target_quantity: '' },
    ]);

    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');

    // Load the supplier options or the logged-in supplier's own profile.
    useEffect(() => {
        let active = true;

        const loadSuppliers = async () => {
            setSupplierLoading(true);
            setError('');

            try {
                if (isSupplier) {
                    const response = await api.get('suppliers/my-profile/');
                    const profile = response.data;

                    if (active) {
                        setSuppliers([profile]);
                        setSupplierId(String(profile.id));
                    }
                } else if (user?.role === 'TRADER') {
                    const response = await api.get('suppliers/');
                    const data = Array.isArray(response.data)
                        ? response.data
                        : response.data?.results || [];

                    if (active) {
                        setSuppliers(data);
                    }
                } else {
                    if (active) {
                        setError(
                            'Only trader and supplier accounts can create purchasing groups.'
                        );
                    }
                }
            } catch (err) {
                console.error('Supplier loading error:', err);

                if (active) {
                    setError(
                        err.response?.data?.detail ||
                        'Unable to load supplier information. Please try again.'
                    );
                }
            } finally {
                if (active) {
                    setSupplierLoading(false);
                }
            }
        };

        loadSuppliers();

        return () => {
            active = false;
        };
    }, [isSupplier, user?.role]);

    // Load available products belonging to the selected supplier.
    useEffect(() => {
        let active = true;

        const loadProducts = async () => {
            if (!supplierId) {
                setProducts([]);
                return;
            }

            setProductsLoading(true);

            try {
                const response = await api.get('products/');
                const data = Array.isArray(response.data)
                    ? response.data
                    : response.data?.results || [];

                const supplierProducts = data.filter(
                    (product) =>
                        String(product.supplier) === String(supplierId) &&
                        product.is_available
                );

                if (active) {
                    setProducts(supplierProducts);
                }
            } catch (err) {
                console.error('Product loading error:', err);

                if (active) {
                    setProducts([]);
                    setError(
                        'Unable to load products for this supplier. Please try again.'
                    );
                }
            } finally {
                if (active) {
                    setProductsLoading(false);
                }
            }
        };

        loadProducts();

        return () => {
            active = false;
        };
    }, [supplierId]);

    const selectedProductIds = useMemo(
        () => items.map((item) => String(item.product)).filter(Boolean),
        [items]
    );

    const selectedSupplier = suppliers.find(
        (supplier) => String(supplier.id) === String(supplierId)
    );

    const updateItem = (index, field, value) => {
        setItems((previous) =>
            previous.map((item, itemIndex) =>
                itemIndex === index
                    ? { ...item, [field]: value }
                    : item
            )
        );
    };

    const addItem = () => {
        setItems((previous) => [
            ...previous,
            { product: '', target_quantity: '' },
        ]);
    };

    const removeItem = (index) => {
        setItems((previous) =>
            previous.length === 1
                ? previous
                : previous.filter((_, itemIndex) => itemIndex !== index)
        );
    };

    const getProduct = (productId) =>
        products.find(
            (product) => String(product.id) === String(productId)
        );

    const formatPrice = (value) =>
        Number(value || 0).toLocaleString('en-KE', {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
        });

    const getErrorMessage = (data) => {
        if (!data) return 'Unable to create the purchasing group.';

        if (typeof data === 'string') return data;

        if (data.detail) return data.detail;

        return Object.entries(data)
            .map(([field, messages]) => {
                const message = Array.isArray(messages)
                    ? messages.join(' ')
                    : typeof messages === 'string'
                        ? messages
                        : JSON.stringify(messages);

                return `${field}: ${message}`;
            })
            .join(' ');
    };

    const handleSupplierChange = (value) => {
        setSupplierId(value);
        setItems([{ product: '', target_quantity: '' }]);
        setError('');
    };

    const handleSubmit = async (event) => {
        event.preventDefault();

        setError('');
        setSuccess('');

        if (!supplierId) {
            setError('Please select a supplier.');
            return;
        }

        if (!title.trim()) {
            setError('Please enter a group title.');
            return;
        }

        if (!closingDate) {
            setError('Please select a closing date and time.');
            return;
        }

        const closingDateValue = new Date(closingDate);

        if (
            Number.isNaN(closingDateValue.getTime()) ||
            closingDateValue <= new Date()
        ) {
            setError('The group closing date must be in the future.');
            return;
        }

        if (fulfilmentMethod === 'DELIVERY' && !deliveryLocation.trim()) {
            setError('Please enter the delivery location.');
            return;
        }

        if (!items.length) {
            setError('Add at least one product to the group.');
            return;
        }

        const productIds = items.map((item) => String(item.product));

        if (productIds.some((id) => !id)) {
            setError('Please select a product for every product row.');
            return;
        }

        if (new Set(productIds).size !== productIds.length) {
            setError('Each product can only be added once to a group.');
            return;
        }

        const invalidItem = items.find((item) => {
            const product = getProduct(item.product);
            const quantity = Number(item.target_quantity);

            return (
                !product ||
                !Number.isInteger(quantity) ||
                quantity < Number(product.minimum_order_quantity)
            );
        });

        if (invalidItem) {
            const product = getProduct(invalidItem.product);

            setError(
                product
                    ? `${product.name} must have a target quantity of at least ${product.minimum_order_quantity} ${product.unit || 'units'}.`
                    : 'Please select valid products and target quantities.'
            );
            return;
        }

        const payload = {
            title: title.trim(),
            description: description.trim(),
            supplier: Number(supplierId),
            products: items.map((item) => ({
                product: Number(item.product),
                target_quantity: Number(item.target_quantity),
            })),
            fulfilment_method: fulfilmentMethod,
            delivery_location:
                fulfilmentMethod === 'DELIVERY'
                    ? deliveryLocation.trim()
                    : '',
            closing_date: closingDateValue.toISOString(),
        };

        setLoading(true);

        try {
            await api.post('groups/', payload);

            setSuccess(
                'Your purchasing group has been created successfully.'
            );

            setTimeout(() => {
                navigate('/groups');
            }, 900);
        } catch (err) {
            console.error('Group creation error:', err);

            setError(
                getErrorMessage(err.response?.data) ||
                'Unable to create the group. Please check your details and try again.'
            );
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="create-group-page">

            {/* Page Header */}
            <header className="create-group-header">
                <Brand
                    to={isSupplier ? '/supplier-dashboard' : '/dashboard'}
                />
            </header>

            <main className="create-group-content">

                <Link to="/groups" className="create-group-back">
                    ← Back to Purchasing Groups
                </Link>

                {/* Introduction */}
                <section className="create-group-intro">
                    <span className="create-group-eyebrow">
                        COLLECTIVE PURCHASING
                    </span>

                    <h1>Create a Purchasing Group</h1>

                    <p>
                        Bring traders together to purchase products in bulk
                        and work towards a shared order target.
                    </p>
                </section>

                {/* Error Message */}
                {error && (
                    <div
                        className="create-group-alert create-group-alert-error"
                        role="alert"
                    >
                        <strong>Unable to continue</strong>
                        <p>{error}</p>
                    </div>
                )}

                {/* Success Message */}
                {success && (
                    <div
                        className="create-group-alert create-group-alert-success"
                        role="status"
                    >
                        <strong>Group created successfully</strong>
                        <p>{success}</p>
                        <span>Taking you back to purchasing groups...</span>
                    </div>
                )}

                <form
                    className="create-group-form"
                    onSubmit={handleSubmit}
                >

                    {/* SECTION 1: BASIC INFORMATION */}
                    <section className="create-group-section">

                        <div className="create-group-section-heading">
                            <span className="create-group-step">01</span>

                            <div>
                                <h2>Group Information</h2>
                                <p>
                                    Provide the basic details of your
                                    purchasing group.
                                </p>
                            </div>
                        </div>

                        <div className="create-group-field">
                            <label htmlFor="group-title">
                                Group Title *
                            </label>

                            <input
                                id="group-title"
                                type="text"
                                value={title}
                                onChange={(e) => setTitle(e.target.value)}
                                placeholder="e.g. Kisii Weekly Bulk Purchase"
                                maxLength={150}
                                required
                            />
                        </div>

                        <div className="create-group-field">
                            <label htmlFor="group-description">
                                Group Description
                            </label>

                            <textarea
                                id="group-description"
                                value={description}
                                onChange={(e) =>
                                    setDescription(e.target.value)
                                }
                                placeholder="Describe the purpose of this purchasing group..."
                                rows={4}
                            />
                        </div>

                        <div className="create-group-field">
                            <label htmlFor="group-closing-date">
                                Group Closing Date and Time *
                            </label>

                            <input
                                id="group-closing-date"
                                type="datetime-local"
                                value={closingDate}
                                onChange={(e) =>
                                    setClosingDate(e.target.value)
                                }
                                required
                            />

                            <small className="create-group-field-hint">
                                The group must close at a future date and
                                time. Closing the group generates the
                                supplier order.
                            </small>
                        </div>

                    </section>

                    {/* SECTION 2: SUPPLIER AND PRODUCTS */}
                    <section className="create-group-section">

                        <div className="create-group-section-heading">
                            <span className="create-group-step">02</span>

                            <div>
                                <h2>Supplier and Products</h2>
                                <p>
                                    Choose the supplier and products that
                                    traders will purchase together.
                                </p>
                            </div>
                        </div>

                        {supplierLoading ? (
                            <div className="create-group-loading">
                                Loading supplier information...
                            </div>
                        ) : isSupplier ? (
                            <div className="create-group-field">
                                <label>Your Supplier Profile</label>

                                <div className="create-group-supplier-locked">
                                    <strong>
                                        {selectedSupplier?.business_name ||
                                            selectedSupplier?.name ||
                                            selectedSupplier?.business?.name ||
                                            user?.username ||
                                            'Your supplier profile'}
                                    </strong>

                                    <span>
                                        This group will be created under
                                        your supplier account.
                                    </span>
                                </div>
                            </div>
                        ) : (
                            <div className="create-group-field">
                                <label htmlFor="group-supplier">
                                    Select Supplier *
                                </label>

                                <select
                                    id="group-supplier"
                                    value={supplierId}
                                    onChange={(e) =>
                                        handleSupplierChange(e.target.value)
                                    }
                                    required
                                >
                                    <option value="">
                                        Choose a supplier
                                    </option>

                                    {suppliers.map((supplier) => (
                                        <option
                                            key={supplier.id}
                                            value={supplier.id}
                                        >
                                            {supplier.business_name ||
                                                supplier.name ||
                                                supplier.business?.name ||
                                                `Supplier #${supplier.id}`}
                                        </option>
                                    ))}
                                </select>
                            </div>
                        )}

                        {selectedSupplier && (
                            <div className="create-group-supplier-info">
                                <span>Selected Supplier</span>

                                <strong>
                                    {selectedSupplier.business_name ||
                                        selectedSupplier.name ||
                                        selectedSupplier.business?.name ||
                                        'Supplier'}
                                </strong>

                                {selectedSupplier.location && (
                                    <small>
                                        {selectedSupplier.location}
                                    </small>
                                )}
                            </div>
                        )}

                        <div className="create-group-products-heading">
                            <div>
                                <h3>Products in this Group</h3>
                                <p>
                                    Add one or more products and set a
                                    target quantity for each.
                                </p>
                            </div>

                            <span className="create-group-product-count">
                                {items.length} {items.length === 1
                                ? 'Product'
                                : 'Products'}
                            </span>
                        </div>

                        {productsLoading ? (
                            <div className="create-group-loading">
                                Loading available products...
                            </div>
                        ) : !supplierId ? (
                            <div className="create-group-empty-products">
                                Select a supplier to view available products.
                            </div>
                        ) : products.length === 0 ? (
                            <div className="create-group-empty-products">
                                No available products were found for this
                                supplier.
                            </div>
                        ) : (
                            <>
                                {items.map((item, index) => {
                                    const selectedProduct = getProduct(
                                        item.product
                                    );

                                    return (
                                        <div
                                            className="create-group-product-row"
                                            key={index}
                                        >
                                            <div className="create-group-product-row-heading">
                                                <strong>
                                                    Product {index + 1}
                                                </strong>

                                                <button
                                                    type="button"
                                                    className="create-group-remove-product"
                                                    onClick={() =>
                                                        removeItem(index)
                                                    }
                                                    disabled={items.length === 1}
                                                >
                                                    Remove
                                                </button>
                                            </div>

                                            <div className="create-group-product-fields">

                                                <div className="create-group-field">
                                                    <label
                                                        htmlFor={`group-product-${index}`}
                                                    >
                                                        Select Product *
                                                    </label>

                                                    <select
                                                        id={`group-product-${index}`}
                                                        value={item.product}
                                                        onChange={(e) =>
                                                            updateItem(
                                                                index,
                                                                'product',
                                                                e.target.value
                                                            )
                                                        }
                                                        required
                                                    >
                                                        <option value="">
                                                            Choose a product
                                                        </option>

                                                        {products.map((product) => (
                                                            <option
                                                                key={product.id}
                                                                value={product.id}
                                                                disabled={
                                                                    selectedProductIds.includes(
                                                                        String(product.id)
                                                                    ) &&
                                                                    String(product.id) !==
                                                                    String(item.product)
                                                                }
                                                            >
                                                                {product.name}
                                                            </option>
                                                        ))}
                                                    </select>
                                                </div>

                                                <div className="create-group-field">
                                                    <label
                                                        htmlFor={`group-quantity-${index}`}
                                                    >
                                                        Target Quantity *
                                                    </label>

                                                    <input
                                                        id={`group-quantity-${index}`}
                                                        type="number"
                                                        min={
                                                            selectedProduct?.minimum_order_quantity ||
                                                            1
                                                        }
                                                        step="1"
                                                        value={item.target_quantity}
                                                        onChange={(e) =>
                                                            updateItem(
                                                                index,
                                                                'target_quantity',
                                                                e.target.value
                                                            )
                                                        }
                                                        placeholder="Enter quantity"
                                                        required
                                                    />
                                                </div>

                                            </div>

                                            {selectedProduct && (
                                                <div className="create-group-product-meta">
                                                    <span>
                                                        Unit: {selectedProduct.unit || 'Units'}
                                                    </span>

                                                    <span>
                                                        Minimum order:{' '}
                                                        {selectedProduct.minimum_order_quantity}
                                                    </span>

                                                    <span>
                                                        Price: KSh{' '}
                                                        {formatPrice(
                                                            selectedProduct.unit_price ??
                                                            selectedProduct.price
                                                        )}
                                                    </span>
                                                </div>
                                            )}
                                        </div>
                                    );
                                })}

                                <button
                                    type="button"
                                    className="create-group-add-product"
                                    onClick={addItem}
                                    disabled={items.length >= products.length}
                                >
                                    + Add Another Product
                                </button>
                            </>
                        )}

                    </section>

                    {/* SECTION 3: FULFILMENT */}
                    <section className="create-group-section">

                        <div className="create-group-section-heading">
                            <span className="create-group-step">03</span>

                            <div>
                                <h2>Fulfilment Preferences</h2>
                                <p>
                                    Choose how traders will receive their
                                    purchased products.
                                </p>
                            </div>
                        </div>

                        <div className="create-group-fulfilment-options">

                            <label
                                className={`create-group-fulfilment-option ${
                                    fulfilmentMethod === 'DELIVERY'
                                        ? 'selected'
                                        : ''
                                }`}
                            >
                                <input
                                    type="radio"
                                    name="fulfilment"
                                    value="DELIVERY"
                                    checked={fulfilmentMethod === 'DELIVERY'}
                                    onChange={() =>
                                        setFulfilmentMethod('DELIVERY')
                                    }
                                />

                                <span>
                                    <strong>Delivery</strong>
                                    <small>
                                        Products will be delivered to the
                                        specified location.
                                    </small>
                                </span>
                            </label>

                            <label
                                className={`create-group-fulfilment-option ${
                                    fulfilmentMethod === 'COLLECTION'
                                        ? 'selected'
                                        : ''
                                }`}
                            >
                                <input
                                    type="radio"
                                    name="fulfilment"
                                    value="COLLECTION"
                                    checked={fulfilmentMethod === 'COLLECTION'}
                                    onChange={() =>
                                        setFulfilmentMethod('COLLECTION')
                                    }
                                />

                                <span>
                                    <strong>Collection</strong>
                                    <small>
                                        Traders will collect their products
                                        from the agreed collection point.
                                    </small>
                                </span>
                            </label>

                        </div>

                        {fulfilmentMethod === 'DELIVERY' && (
                            <div className="create-group-field" style={{ marginTop: '22px' }}>
                                <label htmlFor="delivery-location">
                                    Delivery Location *
                                </label>

                                <input
                                    id="delivery-location"
                                    type="text"
                                    value={deliveryLocation}
                                    onChange={(e) =>
                                        setDeliveryLocation(e.target.value)
                                    }
                                    placeholder="e.g. Kisii Town"
                                    required
                                />

                                <small className="create-group-field-hint">
                                    Enter the preferred delivery location
                                    for this purchasing group.
                                </small>
                            </div>
                        )}

                    </section>

                    {/* SUBMISSION */}
                    <div className="create-group-submit-area">

                        <p>
                            Review your group information, selected products
                            and fulfilment preferences before creating the
                            purchasing group.
                        </p>

                        <div className="create-group-submit-actions">

                            <Link
                                to="/groups"
                                className="create-group-cancel"
                            >
                                Cancel
                            </Link>

                            <button
                                type="submit"
                                className="create-group-submit"
                                disabled={
                                    loading ||
                                    supplierLoading ||
                                    productsLoading ||
                                    !supplierId ||
                                    products.length === 0
                                }
                            >
                                {loading
                                    ? 'Creating Group...'
                                    : 'Create Purchasing Group'}
                            </button>

                        </div>
                    </div>

                </form>
            </main>
        </div>
    );
}

export default CreateGroup;
