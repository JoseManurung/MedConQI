import React, { useEffect, useState } from 'react';
import api from '../../utils/api';
import { useLanguage } from '../../context/LanguageContext';
import { localizeGender } from '../../utils/formatters';
import Avatar from '../common/Avatar';

const AdminUsers = () => {
  const { lang, t } = useLanguage();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchUsers = async () => {
      try {
        const res = await api.get('/api/admin/getAllUsers');
        if (res.data?.success) {
          setUsers(res.data.data || []);
        }
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    fetchUsers();
  }, []);

  return (
    <div className="container py-4">
      <h3 className="fw-bold mb-3">{t.admin.usersTitle}</h3>

      {loading ? (
        <div className="text-center py-5">
          <div className="spinner-border text-info" />
        </div>
      ) : users.length === 0 ? (
        <div className="med-card p-5 text-center med-muted">{t.common.noData}</div>
      ) : (
        <div className="med-card p-3 table-responsive">
          <table className="table align-middle mb-0">
            <thead>
              <tr>
                <th>{t.admin.colName}</th>
                <th>{t.auth.email}</th>
                <th>{t.auth.phone}</th>
                <th>{t.admin.colRole}</th>
                <th>{t.admin.colDemographics}</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u._id}>
                  <td>
                    <div className="d-flex align-items-center gap-2">
                      <Avatar
                        photoUrl={u.profilePhoto?.url}
                        gender={u.demographicProfile?.gender}
                        name={u.fullName}
                        size={36}
                      />
                      <span className="fw-semibold">{u.fullName}</span>
                    </div>
                  </td>
                  <td className="small">{u.email}</td>
                  <td className="small">{u.phone}</td>
                  <td>
                    <span
                      className={`badge ${
                        u.type === 'admin'
                          ? 'text-bg-danger'
                          : u.isdoctor
                          ? 'text-bg-info text-dark'
                          : 'text-bg-secondary'
                      }`}
                    >
                      {u.type === 'admin'
                        ? t.admin.roleAdmin
                        : u.isdoctor
                        ? t.admin.roleDoctor
                        : t.admin.rolePatient}
                    </span>
                  </td>
                  <td className="small med-muted">
                    {localizeGender(u.demographicProfile?.gender, lang)} &bull; {t.common.ageWord}{' '}
                    {u.demographicProfile?.age ?? '-'} &bull;{' '}
                    {u.demographicProfile?.distanceKm ?? '-'} km
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

export default AdminUsers;
