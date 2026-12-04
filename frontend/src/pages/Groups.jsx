
import { useEffect, useState } from 'react';
import api from '../services/api';

function Groups() {
    const [groups, setGroups] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    useEffect(() => {
        const fetchGroups = async () => {
            try {
                const response = await api.get('groups/');
                setGroups(response.data);
            } catch (err) {
                console.error('Groups fetching error:', err);
                setError('Unable to load purchasing groups. Please try again.');
            } finally {
                setLoading(false);
            }
        };

        fetchGroups();
    }, []);

    if (loading) {
        return (
            <div className="container mt-5 text-center">
                <div className="spinner-border text-primary"></div>
                <p className="mt-2">Loading purchasing groups...</p>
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
            <h2 className="mb-2">Explore Purchasing Groups</h2>

            <p className="text-muted mb-4">
                Join other traders and combine your purchasing power.
            </p>

            {groups.length === 0 ? (
                <div className="alert alert-info">
                    No open purchasing groups are currently available.
                </div>
            ) : (
                <div className="row">
                    {groups.map((group) => {
                        const progress = group.target_quantity > 0
                            ? Math.min(
                                (group.total_quantity / group.target_quantity) * 100,
                                100
                            )
                            : 0;

                        return (
                            <div
                                className="col-md-6 col-lg-4 mb-4"
                                key={group.id}
                            >
                                <div className="card h-100 shadow-sm">
                                    <div className="card-body">
                                        <span className="badge bg-success mb-2">
                                            {group.status}
                                        </span>

                                        <h5 className="card-title">
                                            {group.title}
                                        </h5>

                                        <p className="text-muted">
                                            Product: {group.product_name}
                                        </p>

                                        <p>
                                            {group.description ||
                                                'Join this group purchase.'}
                                        </p>

                                        <div className="d-flex justify-content-between mb-2">
                                            <small>Quantity collected</small>
                                            <strong>
                                                {group.total_quantity} / {group.target_quantity}
                                            </strong>
                                        </div>

                                        <div
                                            className="progress mb-3"
                                            style={{ height: '10px' }}
                                        >
                                            <div
                                                className="progress-bar"
                                                role="progressbar"
                                                style={{ width: `${progress}%` }}
                                                aria-valuenow={progress}
                                                aria-valuemin="0"
                                                aria-valuemax="100"
                                            ></div>
                                        </div>

                                        <p className="mb-1">
                                            <strong>Progress:</strong>{' '}
                                            {progress.toFixed(1)}%
                                        </p>

                                        <p className="text-muted small mb-0">
                                            Closing date:{' '}
                                            {new Date(group.closing_date).toLocaleString()}
                                        </p>
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}
        </div>
    );
}

export default Groups;
