import { useState, useEffect } from 'react';
import {
  initPushNotifications,
  subscribeUserToPush,
  unsubscribeUserFromPush,
  checkPushSubscription,
  isNotificationSupported
} from '../services/pushNotification';
import toast from 'react-hot-toast';

export const usePushNotification = (user) => {
  const [isSupported, setIsSupported] = useState(false);
  const [isSubscribed, setIsSubscribed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [permission, setPermission] = useState('default');

  useEffect(() => {
    const supported = isNotificationSupported();
    setIsSupported(supported);

    if (supported) {
      initPushNotifications();
    }
  }, []);

  useEffect(() => {
    if (user && isSupported) {
      checkStatus();
    }
  }, [user, isSupported]);

  const checkStatus = async () => {
    setLoading(true);
    try {
      setPermission(Notification.permission);
      const subscribed = await checkPushSubscription();
      setIsSubscribed(subscribed);
    } catch (error) {
      console.error('Failed to check subscription:', error);
    } finally {
      setLoading(false);
    }
  };

  const enable = async () => {
    setLoading(true);
    try {
      const success = await subscribeUserToPush();
      if (success) {
        setIsSubscribed(true);
        setPermission('granted');
        toast.success('✅ Notifications enabled');
      }
      return success;
    } catch (error) {
      console.error('Enable error:', error);
      return false;
    } finally {
      setLoading(false);
    }
  };

  const disable = async () => {
    setLoading(true);
    try {
      const success = await unsubscribeUserFromPush();
      if (success) {
        setIsSubscribed(false);
        toast.success('Notifications disabled');
      }
      return success;
    } catch (error) {
      console.error('Disable error:', error);
      return false;
    } finally {
      setLoading(false);
    }
  };

  return {
    isSupported,
    isSubscribed,
    loading,
    permission,
    enable,
    disable,
    refresh: checkStatus
  };
};