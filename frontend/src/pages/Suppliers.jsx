
import { useEffect, useState } from 'react';
import api from '../services/api';

function Suppliers() {
    const [suppliers, setSuppliers] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    useEffect(() => {
        const fetchSuppliers = async () => {
            try {
                const response = await api.get('suppliers/');
                setSuppliers(response.data);
            } catch (err) {
                console.error('Supplier fetching error:', err);
                setError('Unable to load suppliers. Please try again.');
            } finally {
                setLoading(false);
            }
        };

        fetchSuppliers();
    }, []);

    if (loading) {
        return (
            <div className="container mt-5 text-center">
                <div className="spinner-border text-primary"></div>
                <p className="mt-2">Loading suppliers...</p>
            </div>
        );
    }

    if (error) {
        return (
            <div className="container mt-5">
                <div className="alert alert-danger">{error}</div>
            </div>
        );
    }

    return (
        <div className="container mt-5">
            <h2 className="mb-4">Verified Suppliers</h2>

            {suppliers.length === 0 ? (
                <div className="alert alert-info">
                    No verified suppliers are currently available.
                </div>
            ) : (
                <div className="row">
                    {suppliers.map((supplier) => (
                        <div
                            className="col-md-4 mb-4"
                            key={supplier.id}
                        >
                            <div className="card h-100 shadow-sm">
                                <div className="card-body">
                                    <h5 className="card-title">
                                        {supplier.business_name}
                                    </h5>

                                    <p className="card-text">
                                        {supplier.business_description ||
                                            'No business description available.'}
                                    </p>

                                    <p>
                                        <strong>Location:</strong>{' '}
                                        {supplier.location}
                                    </p>

                                    <span className="badge bg-success">
                                        Verified Supplier
                                    </span>
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}

export default Suppliers;
