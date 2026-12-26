import React, { createContext, useContext, useEffect, useState } from 'react';

const PreferencesContext = createContext();

const TIME_FORMAT_KEY = 'medconqi_time_format';
const REMINDER_KEY = 'medconqi_reminder_pref';

const DEFAULT_REMINDER = {
  enabled: true,
  preset: '24h',
  customValue: 12,
  customUnit: 'hours',
  channel: 'all',
};

export const PreferencesProvider = ({ children }) => {
  const [timeFormat, setTimeFormat] = useState(() => {
    const saved = localStorage.getItem(TIME_FORMAT_KEY);
    return saved === '24h' || saved === '12h' ? saved : '12h';
  });

  const [reminder, setReminder] = useState(() => {
    try {
      const saved = localStorage.getItem(REMINDER_KEY);
      if (saved) {
        return { ...DEFAULT_REMINDER, ...JSON.parse(saved) };
      }
    } catch {
      // ignore malformed storage
    }
    return DEFAULT_REMINDER;
  });

  useEffect(() => {
    localStorage.setItem(TIME_FORMAT_KEY, timeFormat);
  }, [timeFormat]);

  useEffect(() => {
    localStorage.setItem(REMINDER_KEY, JSON.stringify(reminder));
  }, [reminder]);

  const applyUserPreferences = (prefs) => {
    if (!prefs) return;
    if (prefs.timeFormat === '12h' || prefs.timeFormat === '24h') {
      setTimeFormat(prefs.timeFormat);
    }
    if (prefs.reminder) {
      setReminder({ ...DEFAULT_REMINDER, ...prefs.reminder });
    }
  };

  return (
    <PreferencesContext.Provider
      value={{
        timeFormat,
        setTimeFormat,
        reminder,
        setReminder,
        applyUserPreferences,
      }}
    >
      {children}
    </PreferencesContext.Provider>
  );
};

export const usePreferences = () => useContext(PreferencesContext);
