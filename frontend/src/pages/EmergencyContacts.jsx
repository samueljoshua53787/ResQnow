import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import styles from './EmergencyContacts.module.css';
import { Input } from '../components/Input';
import { Button } from '../components/Button';
import { AlertBanner } from '../components/AlertBanner';
import { getEmergencyContacts, saveEmergencyContacts } from '../services/userService';
import { UserCheck, Save, ArrowRight } from 'lucide-react';

const INITIAL_CONTACTS = [
  { name: 'Parent / Spouse', phone: '+91 98765 43210', relationship: 'Family' },
  { name: 'Secondary Contact', phone: '+91 98765 43211', relationship: 'Sibling / Relative' },
  { name: 'Doctor / Physician', phone: '+91 98765 43212', relationship: 'Medical Doctor' },
  { name: 'Trusted Friend', phone: '+91 98765 43213', relationship: 'Friend' }
];

export const EmergencyContacts = () => {
  const navigate = useNavigate();
  const [contacts, setContacts] = useState(INITIAL_CONTACTS);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [successMsg, setSuccessMsg] = useState(null);

  useEffect(() => {
    const fetchContacts = async () => {
      try {
        const res = await getEmergencyContacts();
        if (res.data && res.data.length === 4) {
          setContacts(res.data);
        }
      } catch (err) {
        // Default placeholders remain if none exist yet
      }
    };
    fetchContacts();
  }, []);

  const handleChange = (index, field, value) => {
    const updated = [...contacts];
    updated[index][field] = value;
    setContacts(updated);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const res = await saveEmergencyContacts(contacts);
      if (res.success) {
        setSuccessMsg('4 Emergency contacts saved successfully!');
        setTimeout(() => {
          navigate('/dashboard');
        }, 1200);
      }
    } catch (err) {
      setError(err.message || 'Failed to save emergency contacts.');
    } finally {
      setLoading(false);
    }
  };

  const handleSendTestSms = () => {
    setSuccessMsg('📱 [SMS Dispatch Test]: Test alert sent to all 4 contacts: "ALERT: ResQnow test emergency signal received!"');
  };

  return (
    <div className={styles.container}>
      <div className={styles.card}>
        <div className={styles.header}>
          <h1 className={styles.title}>Emergency Contacts Setup</h1>
          <p className={styles.subtitle}>
            Enter <strong>exactly 4 emergency contacts</strong>. During an escalated crash alarm, SMS alerts and live GPS maps will be automatically dispatched to these contacts.
          </p>
        </div>

        {error && <AlertBanner type="danger" message={error} />}
        {successMsg && <AlertBanner type="success" message={successMsg} />}

        <form onSubmit={handleSubmit}>
          <div className={styles.contactGrid}>
            {contacts.map((contact, idx) => (
              <div key={idx} className={styles.contactBox}>
                <div className={styles.contactBoxTitle}>
                  <UserCheck size={16} /> Contact #{idx + 1}
                </div>
                <div className={styles.fieldRow}>
                  <Input
                    label="Full Name"
                    placeholder="Contact Name"
                    value={contact.name}
                    onChange={(e) => handleChange(idx, 'name', e.target.value)}
                    required
                  />
                  <Input
                    label="Phone Number"
                    placeholder="+91 98765 43210"
                    value={contact.phone}
                    onChange={(e) => handleChange(idx, 'phone', e.target.value)}
                    required
                  />
                  <Input
                    label="Relationship"
                    placeholder="e.g. Spouse / Sibling"
                    value={contact.relationship}
                    onChange={(e) => handleChange(idx, 'relationship', e.target.value)}
                    required
                  />
                </div>
              </div>
            ))}
          </div>

          <Button variant="primary" type="submit" size="large" fullWidth disabled={loading}>
            {loading ? 'Saving Contacts...' : 'Save & Continue to Driving Dashboard'} <ArrowRight size={20} />
          </Button>
        </form>
      </div>
    </div>
  );
};
