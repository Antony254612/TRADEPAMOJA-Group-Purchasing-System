
import { useEffect, useMemo, useState } from 'react';
import {
    Link,
    useNavigate,
    useSearchParams,
} from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import Brand from '../components/Brand';
import './Products.css';

const PRODUCT_CATEGORIES = [
    ['FOOD', 'Food and Groceries'],
    ['CLOTHING', 'Clothing'],
    ['ELECTRONICS', 'Electronics'],
    ['BEAUTY', 'Beauty and Cosmetics'],
    ['HOUSEHOLD', 'Household Goods'],
    ['OTHER', 'Other'],
];

const EMPTY_PRODUCT_FORM = {
    name: '',
    description: '',
    category: 'OTHER',
    unit: '',
    minimum_order_quantity: '1',
    wholesale_price: '',
};

const getCategoryLabel = (category) => {
    const match = PRODUCT_CATEGORIES.find(
        ([value]) => value === category
    );

    return match ? match[1] : category || 'General';
};

const getErrorMessage = (err, fallback) => {
    const data = err.response?.data;

    if (typeof data?.detail === 'string') {
        return data.detail;
    }

    if (typeof data?.error === 'string') {
        return data.error;
    }

    if (data && typeof data === 'object') {
        const messages = Object.values(data)
            .flat()
            .filter((value) => typeof value === 'string');

        if (messages.length) {
            return messages.join(' ');
        }
    }

    return fallback;
};

function ProductImage({ image, name }) {
    const [imageFailed, setImageFailed] = useState(false);

    if (!image || imageFailed) {
        return (
            <div className="product-image-placeholder">
                <span aria-hidden="true">▧</span>
                <small>Product image unavailable</small>
            </div>
        );
    }

    return (
        <img
            className="product-image"
            src={image}
            alt={name}
            loading="lazy"
            onError={() => setImageFailed(true)}
        />
    );
}

function Products() {
    const { user, logout, isAuthenticated } = useAuth();
    const navigate = useNavigate();
    const [searchParams, setSearchParams] = useSearchParams();

    const [products, setProducts] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [retryCount, setRetryCount] = useState(0);

    // Marketplace filters.
    const [searchTerm, setSearchTerm] = useState('');
    const [selectedCategory, setSelectedCategory] = useState(() => {
        const category = searchParams.get('category');

        return PRODUCT_CATEGORIES.some(
            ([value]) => value === category
        ) ? category : 'All';
    });

    const [sortOrder, setSortOrder] = useState('name');
    const [availabilityFilter, setAvailabilityFilter] = useState('All');
    const [minPrice, setMinPrice] = useState('');
    const [maxPrice, setMaxPrice] = useState('');

    // Supplier management.
    const [showProductForm, setShowProductForm] = useState(false);
    const [editingProduct, setEditingProduct] = useState(null);
    const [productForm, setProductForm] = useState(EMPTY_PRODUCT_FORM);
    const [imageFile, setImageFile] = useState(null);
    const [imagePreview, setImagePreview] = useState('');
    const [createError, setCreateError] = useState('');
    const [savingProduct, setSavingProduct] = useState(false);
    const [updatingProductId, setUpdatingProductId] = useState(null);
    const [deletingProductId, setDeletingProductId] = useState(null);
    const [managementError, setManagementError] = useState('');

    const isSupplier = user?.role === 'SUPPLIER';
    const isTrader = user?.role === 'TRADER';

    const dashboardLink = isSupplier
        ? '/supplier-dashboard'
        : '/dashboard';

    useEffect(() => {
        const category = searchParams.get('category');

        const validCategory = PRODUCT_CATEGORIES.some(
            ([value]) => value === category
        ) ? category : 'All';

        setSelectedCategory(validCategory);
    }, [searchParams]);

    // Fetch products.
    useEffect(() => {
        let isMounted = true;

        const fetchProducts = async () => {
            setLoading(true);
            setError('');

            try {
                const response = await api.get('products/');
                const data = response.data;

                const productList = Array.isArray(data)
                    ? data
                    : Array.isArray(data?.results)
                        ? data.results
                        : [];

                if (isMounted) {
                    setProducts(productList);
                }
            } catch (err) {
                console.error('Product fetching error:', err);

                if (isMounted) {
                    setError(
                        'Unable to load products. Please try again.'
                    );
                }
            } finally {
                if (isMounted) {
                    setLoading(false);
                }
            }
        };

        fetchProducts();

        return () => {
            isMounted = false;
        };
    }, [retryCount]);

    const getCategory = (product) => {
        if (typeof product.category === 'string') {
            return product.category;
        }

        return product.category?.name || 'General';
    };

    const formatPrice = (price) => {
        const amount = Number(price);

        if (!Number.isFinite(amount)) {
            return '0.00';
        }

        return amount.toLocaleString('en-KE', {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
        });
    };

    // Filter and sort marketplace products.
    const filteredProducts = useMemo(() => {
        let result = [...products];
        const search = searchTerm.trim().toLowerCase();

        if (search) {
            result = result.filter((product) => {
                const name = product.name?.toLowerCase() || '';
                const description =
                    product.description?.toLowerCase() || '';
                const category = getCategory(product).toLowerCase();

                return (
                    name.includes(search) ||
                    description.includes(search) ||
                    category.includes(search)
                );
            });
        }

        if (selectedCategory !== 'All') {
            result = result.filter(
                (product) =>
                    getCategory(product) === selectedCategory
            );
        }

        if (availabilityFilter !== 'All') {
            const available = availabilityFilter === 'Available';

            result = result.filter(
                (product) =>
                    Boolean(product.is_available) === available
            );
        }

        if (minPrice !== '') {
            result = result.filter(
                (product) =>
                    Number(product.wholesale_price) >= Number(minPrice)
            );
        }

        if (maxPrice !== '') {
            result = result.filter(
                (product) =>
                    Number(product.wholesale_price) <= Number(maxPrice)
            );
        }

        if (sortOrder === 'price-low') {
            result.sort(
                (a, b) =>
                    Number(a.wholesale_price) -
                    Number(b.wholesale_price)
            );
        } else if (sortOrder === 'price-high') {
            result.sort(
                (a, b) =>
                    Number(b.wholesale_price) -
                    Number(a.wholesale_price)
            );
        } else {
            result.sort((a, b) =>
                (a.name || '').localeCompare(b.name || '')
            );
        }

        return result;
    }, [
        products,
        searchTerm,
        selectedCategory,
        availabilityFilter,
        minPrice,
        maxPrice,
        sortOrder,
    ]);

    const handleResetFilters = () => {
        setSearchTerm('');
        setSelectedCategory('All');
        setSortOrder('name');
        setAvailabilityFilter('All');
        setMinPrice('');
        setMaxPrice('');

        const params = new URLSearchParams(searchParams);
        params.delete('category');
        setSearchParams(params);
    };

    const hasActiveFilters =
        searchTerm.trim() !== '' ||
        selectedCategory !== 'All' ||
        availabilityFilter !== 'All' ||
        minPrice !== '' ||
        maxPrice !== '' ||
        sortOrder !== 'name';

    // Clean up temporary image previews.
    useEffect(() => {
        return () => {
            if (imagePreview?.startsWith('blob:')) {
                URL.revokeObjectURL(imagePreview);
            }
        };
    }, [imagePreview]);

    const handleLogout = async () => {
        try {
            await logout();
            navigate('/login');
        } catch (err) {
            console.error('Logout error:', err);
        }
    };

    const handleProductFieldChange = (event) => {
        const { name, value } = event.target;

        setProductForm((current) => ({
            ...current,
            [name]: value,
        }));
    };

    const handleImageChange = (event) => {
        const file = event.target.files?.[0] || null;

        setCreateError('');

        if (file && !file.type.startsWith('image/')) {
            setImageFile(null);
            setImagePreview('');
            event.target.value = '';
            setCreateError('Choose a valid image file.');
            return;
        }

        if (file && file.size > 5 * 1024 * 1024) {
            setImageFile(null);
            setImagePreview('');
            event.target.value = '';

            setCreateError(
                'Product images must not exceed 5 MB.'
            );
            return;
        }

        setImageFile(file);
        setImagePreview(
            file ? URL.createObjectURL(file) : ''
        );
    };

    const resetProductForm = () => {
        setProductForm(EMPTY_PRODUCT_FORM);
        setImageFile(null);
        setImagePreview('');
        setEditingProduct(null);
        setCreateError('');
        setShowProductForm(false);
    };

    // Open the form for creating a product.
    const openCreateForm = () => {
        resetProductForm();
        setShowProductForm(true);
    };

    // Open the form with existing product details.
    const handleEditProduct = (product) => {
        setEditingProduct(product);

        setProductForm({
            name: product.name || '',
            description: product.description || '',
            category: product.category || 'OTHER',
            unit: product.unit || '',
            minimum_order_quantity: String(
                product.minimum_order_quantity ?? 1
            ),
            wholesale_price: String(
                product.wholesale_price ?? ''
            ),
        });

        setImageFile(null);
        setImagePreview(product.image || '');
        setCreateError('');
        setShowProductForm(true);

        window.scrollTo({
            top: 0,
            behavior: 'smooth',
        });
    };

    // Create or update a product.
    const handleSaveProduct = async (event) => {
        event.preventDefault();

        setSavingProduct(true);
        setCreateError('');

        const payload = new FormData();

        Object.entries(productForm).forEach(([key, value]) => {
            payload.append(key, value);
        });

        if (imageFile) {
            payload.append('image', imageFile);
        }

        try {
            let response;

            if (editingProduct) {
                response = await api.patch(
                    `products/${editingProduct.id}/`,
                    payload
                );

                setProducts((current) =>
                    current.map((product) =>
                        product.id === editingProduct.id
                            ? response.data
                            : product
                    )
                );
            } else {
                payload.append('is_available', 'true');

                response = await api.post(
                    'products/',
                    payload
                );

                setProducts((current) => [
                    ...current,
                    response.data,
                ]);
            }

            resetProductForm();
        } catch (err) {
            console.error('Product save error:', err);

            setCreateError(
                getErrorMessage(
                    err,
                    editingProduct
                        ? 'Unable to update product. Please try again.'
                        : 'Unable to create product. Please try again.'
                )
            );
        } finally {
            setSavingProduct(false);
        }
    };

    // Toggle availability.
    const handleToggleAvailability = async (product) => {
        setUpdatingProductId(product.id);
        setManagementError('');

        try {
            const response = await api.patch(
                `products/${product.id}/`,
                {
                    is_available: !product.is_available,
                }
            );

            setProducts((current) =>
                current.map((item) =>
                    item.id === product.id
                        ? response.data
                        : item
                )
            );
        } catch (err) {
            console.error('Availability update error:', err);

            setManagementError(
                getErrorMessage(
                    err,
                    'Unable to update product availability.'
                )
            );
        } finally {
            setUpdatingProductId(null);
        }
    };

    // Delete a product.
    const handleDeleteProduct = async (product) => {
        const confirmed = window.confirm(
            `Are you sure you want to delete "${product.name}"? This action cannot be undone.`
        );

        if (!confirmed) {
            return;
        }

        setDeletingProductId(product.id);
        setManagementError('');

        try {
            await api.delete(`products/${product.id}/`);

            setProducts((current) =>
                current.filter((item) => item.id !== product.id)
            );

            if (editingProduct?.id === product.id) {
                resetProductForm();
            }
        } catch (err) {
            console.error('Product deletion error:', err);

            setManagementError(
                getErrorMessage(
                    err,
                    'Unable to delete this product. You may need to mark it unavailable instead.'
                )
            );
        } finally {
            setDeletingProductId(null);
        }
    };

    return (
        <div className="products-page">

            {/* NAVIGATION */}
            <header className="products-header">
                <Brand to="/" />

                <nav className="products-nav" aria-label="Main navigation">
                    {isAuthenticated ? (
                        <>
                            <Link to={dashboardLink}>Dashboard</Link>

                            <Link
                                to="/products"
                                className="active"
                                aria-current="page"
                            >
                                Explore Products
                            </Link>

                            <Link to="/suppliers">Suppliers</Link>
                            <Link to="/groups">Purchasing Groups</Link>

                            {isTrader && (
                                <>
                                    <Link to="/my-groups">My Groups</Link>
                                    <Link to="/my-orders">My Orders</Link>
                                </>
                            )}

                            {isSupplier && (
                                <Link to="/supplier-orders">
                                    Incoming Orders
                                </Link>
                            )}

                            <button
                                type="button"
                                className="products-logout-button"
                                onClick={handleLogout}
                            >
                                Log Out
                            </button>
                        </>
                    ) : (
                        <>
                            <Link
                                to="/products"
                                className="active"
                                aria-current="page"
                            >
                                Explore Products
                            </Link>

                            <Link to="/suppliers">Suppliers</Link>
                            <Link to="/login">Login</Link>

                            <Link
                                to="/register"
                                className="products-get-started"
                            >
                                Get Started
                            </Link>
                        </>
                    )}
                </nav>
            </header>

            <main className="products-content">

                {/* INTRODUCTION */}
                <section className="products-intro">
                    <span className="products-eyebrow">
                        Collective Buying Marketplace
                    </span>

                    <h1>Explore Products</h1>

                    <p>
                        Discover wholesale products and find opportunities
                        to purchase together with other traders.
                    </p>
                </section>

                {/* MARKETPLACE OVERVIEW */}
                {!loading && !error && products.length > 0 && (
                    <section className="products-overview">
                        <div className="products-overview-item">
                            <span className="products-overview-number">
                                {products.length}
                            </span>
                            <span className="products-overview-label">
                                Marketplace Products
                            </span>
                        </div>

                        <div className="products-overview-item">
                            <span className="products-overview-number">
                                {new Set(
                                    products.map(getCategory)
                                ).size}
                            </span>
                            <span className="products-overview-label">
                                Product Categories
                            </span>
                        </div>

                        <div className="products-overview-item">
                            <span className="products-overview-number">
                                {products.filter(
                                    (product) => product.is_available
                                ).length}
                            </span>
                            <span className="products-overview-label">
                                Available Products
                            </span>
                        </div>
                    </section>
                )}

                {/* SUPPLIER PRODUCT MANAGEMENT */}
                {isSupplier && (
                    <section className="supplier-product-create">
                        <div className="supplier-product-create-heading">
                            <div>
                                <h2>Manage your products</h2>
                                <p>
                                    Add, edit and manage your wholesale catalogue.
                                </p>
                            </div>

                            <button
                                type="button"
                                className="supplier-product-toggle"
                                onClick={() => {
                                    if (showProductForm) {
                                        resetProductForm();
                                    } else {
                                        openCreateForm();
                                    }
                                }}
                                aria-expanded={showProductForm}
                                aria-controls="supplier-product-form"
                            >
                                {showProductForm
                                    ? 'Cancel'
                                    : '+ Add product'}
                            </button>
                        </div>

                        {showProductForm && (
                            <form
                                id="supplier-product-form"
                                className="supplier-product-form"
                                onSubmit={handleSaveProduct}
                            >
                                <h3 className="supplier-product-form-title">
                                    {editingProduct
                                        ? 'Edit product details'
                                        : 'Add a new product'}
                                </h3>

                                {createError && (
                                    <div
                                        className="supplier-product-error"
                                        role="alert"
                                    >
                                        {createError}
                                    </div>
                                )}

                                <div className="supplier-product-fields">
                                    <label>
                                        Product name

                                        <input
                                            name="name"
                                            value={productForm.name}
                                            onChange={handleProductFieldChange}
                                            maxLength={200}
                                            required
                                        />
                                    </label>

                                    <label>
                                        Category

                                        <select
                                            name="category"
                                            value={productForm.category}
                                            onChange={handleProductFieldChange}
                                            required
                                        >
                                            {PRODUCT_CATEGORIES.map(
                                                ([value, label]) => (
                                                    <option
                                                        key={value}
                                                        value={value}
                                                    >
                                                        {label}
                                                    </option>
                                                )
                                            )}
                                        </select>
                                    </label>

                                    <label>
                                        Unit (e.g. kilogram, carton)

                                        <input
                                            name="unit"
                                            value={productForm.unit}
                                            onChange={handleProductFieldChange}
                                            maxLength={50}
                                            required
                                        />
                                    </label>

                                    <label>
                                        Minimum order quantity

                                        <input
                                            name="minimum_order_quantity"
                                            type="number"
                                            min="1"
                                            step="1"
                                            value={
                                                productForm.minimum_order_quantity
                                            }
                                            onChange={handleProductFieldChange}
                                            required
                                        />
                                    </label>

                                    <label>
                                        Wholesale price (KES)

                                        <input
                                            name="wholesale_price"
                                            type="number"
                                            min="0.01"
                                            step="0.01"
                                            value={productForm.wholesale_price}
                                            onChange={handleProductFieldChange}
                                            required
                                        />
                                    </label>

                                    <label className="supplier-product-description">
                                        Description

                                        <textarea
                                            name="description"
                                            value={productForm.description}
                                            onChange={handleProductFieldChange}
                                            rows="3"
                                        />
                                    </label>
                                </div>

                                <div className="supplier-product-image-field">
                                    <label htmlFor="supplier-product-image">
                                        Product image{' '}
                                        <span>(optional, max 5 MB)</span>
                                    </label>

                                    <input
                                        id="supplier-product-image"
                                        type="file"
                                        accept="image/*"
                                        onChange={handleImageChange}
                                    />

                                    {imagePreview && (
                                        <img
                                            className="supplier-product-image-preview"
                                            src={imagePreview}
                                            alt="Product preview"
                                        />
                                    )}

                                    {editingProduct && (
                                        <small>
                                            Leave the image field empty to
                                            keep the existing image.
                                        </small>
                                    )}
                                </div>

                                <div className="supplier-product-form-actions">
                                    <button
                                        type="submit"
                                        className="supplier-product-submit"
                                        disabled={savingProduct}
                                    >
                                        {savingProduct
                                            ? 'Saving...'
                                            : editingProduct
                                                ? 'Save changes'
                                                : 'Create product'}
                                    </button>

                                    <button
                                        type="button"
                                        className="supplier-product-cancel"
                                        onClick={resetProductForm}
                                        disabled={savingProduct}
                                    >
                                        Cancel
                                    </button>
                                </div>
                            </form>
                        )}
                    </section>
                )}

                {/* DISCOVERY AND FILTERS */}
                {!loading && !error && products.length > 0 && (
                    <section className="products-discovery">
                        <div className="products-discovery-heading">
                            <div>
                                <span className="products-eyebrow">
                                    FIND WHAT YOU NEED
                                </span>
                                <h2>Discover wholesale products</h2>
                            </div>

                            <span className="products-discovery-count">
                                {filteredProducts.length} results
                            </span>
                        </div>

                        <div className="products-toolbar">
                            <div className="products-search">
                                <span className="search-icon" aria-hidden="true">
                                    ⌕
                                </span>

                                <input
                                    type="search"
                                    placeholder="Search products..."
                                    value={searchTerm}
                                    onChange={(event) =>
                                        setSearchTerm(event.target.value)
                                    }
                                    aria-label="Search products"
                                />
                            </div>

                            <div className="products-filters">
                                <select
                                    value={selectedCategory}
                                    onChange={(event) => {
                                        const category = event.target.value;
                                        setSelectedCategory(category);

                                        const params =
                                            new URLSearchParams(searchParams);

                                        if (category === 'All') {
                                            params.delete('category');
                                        } else {
                                            params.set('category', category);
                                        }

                                        setSearchParams(params);
                                    }}
                                    aria-label="Filter by category"
                                >
                                    <option value="All">All Categories</option>

                                    {PRODUCT_CATEGORIES.map(
                                        ([value, label]) => (
                                            <option key={value} value={value}>
                                                {label}
                                            </option>
                                        )
                                    )}
                                </select>

                                <select
                                    value={availabilityFilter}
                                    onChange={(event) =>
                                        setAvailabilityFilter(
                                            event.target.value
                                        )
                                    }
                                    aria-label="Filter by availability"
                                >
                                    <option value="All">
                                        All Availability
                                    </option>
                                    <option value="Available">
                                        Available
                                    </option>
                                    <option value="Unavailable">
                                        Unavailable
                                    </option>
                                </select>

                                <select
                                    value={sortOrder}
                                    onChange={(event) =>
                                        setSortOrder(event.target.value)
                                    }
                                    aria-label="Sort products"
                                >
                                    <option value="name">Sort: Name</option>
                                    <option value="price-low">
                                        Price: Low to High
                                    </option>
                                    <option value="price-high">
                                        Price: High to Low
                                    </option>
                                </select>
                            </div>

                            <div className="products-price-filters">
                                <label>
                                    <span>Minimum price (KES)</span>
                                    <input
                                        type="number"
                                        min="0"
                                        step="0.01"
                                        placeholder="0.00"
                                        value={minPrice}
                                        onChange={(event) =>
                                            setMinPrice(event.target.value)
                                        }
                                        aria-label="Minimum wholesale price"
                                    />
                                </label>

                                <label>
                                    <span>Maximum price (KES)</span>
                                    <input
                                        type="number"
                                        min="0"
                                        step="0.01"
                                        placeholder="No limit"
                                        value={maxPrice}
                                        onChange={(event) =>
                                            setMaxPrice(event.target.value)
                                        }
                                        aria-label="Maximum wholesale price"
                                    />
                                </label>
                            </div>
                        </div>
                    </section>
                )}

                {/* MANAGEMENT ERROR */}
                {isSupplier && managementError && (
                    <div
                        className="supplier-product-management-error"
                        role="alert"
                    >
                        <strong>Product management:</strong>{' '}
                        {managementError}

                        <button
                            type="button"
                            onClick={() => setManagementError('')}
                            aria-label="Dismiss error"
                        >
                            ×
                        </button>
                    </div>
                )}

                {/* LOADING */}
                {loading && (
                    <div className="products-message">
                        <div className="products-spinner"></div>
                        <p>Loading available products...</p>
                    </div>
                )}

                {/* FETCH ERROR */}
                {!loading && error && (
                    <div className="products-message products-error">
                        <h3>Unable to load products</h3>
                        <p>{error}</p>

                        <button
                            className="products-retry-button"
                            onClick={() =>
                                setRetryCount((count) => count + 1)
                            }
                        >
                            Try Again
                        </button>
                    </div>
                )}

                {/* EMPTY MARKETPLACE */}
                {!loading && !error && products.length === 0 && (
                    <div className="products-message">
                        <div className="empty-products-icon">▧</div>
                        <h3>No products available</h3>
                        <p>
                            There are currently no products available.
                            Please check again later.
                        </p>
                    </div>
                )}

                {/* PRODUCT RESULTS */}
                {!loading && !error && products.length > 0 && (
                    <>
                        <div className="products-results">
                            <span>
                                Showing{' '}
                                <strong>{filteredProducts.length}</strong>
                                {' '}of{' '}
                                <strong>{products.length}</strong>
                                {' '}products
                            </span>

                            {hasActiveFilters && (
                                <button
                                    type="button"
                                    className="clear-filters-button"
                                    onClick={handleResetFilters}
                                >
                                    Clear all filters
                                </button>
                            )}
                        </div>

                        {filteredProducts.length > 0 ? (
                            <section className="products-grid">
                                {filteredProducts.map((product) => (
                                    <article
                                        className="product-card"
                                        key={product.id}
                                    >
                                        <div className="product-card-image">
                                            <ProductImage
                                                image={product.image}
                                                name={product.name}
                                            />

                                            <span
                                                className={`product-status-badge ${
                                                    product.is_available
                                                        ? 'is-available'
                                                        : 'is-unavailable'
                                                }`}
                                            >
                                                {product.is_available
                                                    ? 'AVAILABLE'
                                                    : 'UNAVAILABLE'}
                                            </span>
                                        </div>

                                        <div className="product-card-info">
                                            <div className="product-card-category">
                                                <span className="product-category-label">
                                                    {getCategoryLabel(
                                                        getCategory(product)
                                                    )}
                                                </span>
                                            </div>

                                            <div className="product-card-heading">
                                                <h2>{product.name}</h2>

                                                <div className="product-price-block">
                                                    <span className="product-price-caption">
                                                        Wholesale price
                                                    </span>

                                                    <strong className="product-price">
                                                        <span>KES</span>{' '}
                                                        {formatPrice(
                                                            product.wholesale_price
                                                        )}
                                                    </strong>
                                                </div>
                                            </div>

                                            <p className="product-description">
                                                {product.description ||
                                                    'Quality wholesale product available for collective purchasing.'}
                                            </p>

                                            <div className="product-card-details">
                                                <div className="product-detail-item product-detail-unit">
                                                    <span className="product-detail-label">
                                                        UNIT
                                                    </span>
                                                    <strong>
                                                        {product.unit || 'Not specified'}
                                                    </strong>
                                                </div>

                                                <div className="product-detail-item product-detail-moq">
                                                    <span className="product-detail-label">
                                                        MINIMUM ORDER
                                                    </span>
                                                    <strong>
                                                        {product.minimum_order_quantity ?? '—'}
                                                    </strong>
                                                </div>
                                            </div>

                                            {/* SUPPLIER ACTIONS */}
                                            {isSupplier && (
                                                <div className="product-management-actions">
                                                    <button
                                                        type="button"
                                                        className="product-edit-button"
                                                        onClick={() =>
                                                            handleEditProduct(product)
                                                        }
                                                    >
                                                        Edit product
                                                    </button>

                                                    <button
                                                        type="button"
                                                        className="product-availability-button"
                                                        onClick={() =>
                                                            handleToggleAvailability(product)
                                                        }
                                                        disabled={
                                                            updatingProductId === product.id
                                                        }
                                                    >
                                                        {updatingProductId === product.id
                                                            ? 'Updating...'
                                                            : product.is_available
                                                                ? 'Mark unavailable'
                                                                : 'Make available'}
                                                    </button>

                                                    <button
                                                        type="button"
                                                        className="product-delete-button"
                                                        onClick={() =>
                                                            handleDeleteProduct(product)
                                                        }
                                                        disabled={
                                                            deletingProductId === product.id
                                                        }
                                                    >
                                                        {deletingProductId === product.id
                                                            ? 'Deleting...'
                                                            : 'Delete product'}
                                                    </button>
                                                </div>
                                            )}
                                        </div>
                                    </article>
                                ))}
                            </section>
                        ) : (
                            <div className="products-message">
                                <h3>No matching products</h3>
                                <p>
                                    Try changing your search term, category,
                                    availability or price filters.
                                </p>

                                <button
                                    className="products-retry-button"
                                    onClick={handleResetFilters}
                                >
                                    Clear Filters
                                </button>
                            </div>
                        )}
                    </>
                )}

                {/* VISITOR CALL TO ACTION */}
                {!isAuthenticated && (
                    <section className="products-visitor-cta">
                        <h2>Ready to purchase together?</h2>
                        <p>
                            Create an account to access purchasing groups,
                            join other traders and participate in collective
                            orders.
                        </p>
                        <Link to="/register">Get Started</Link>
                    </section>
                )}
            </main>
        </div>
    );
}

export default Products;
