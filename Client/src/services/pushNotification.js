import api from './api';
import toast from 'react-hot-toast';

export const isNotificationSupported = () => {
  return 'Notification' in window && 'serviceWorker' in navigator && 'PushManager' in window;
};

export const requestNotificationPermission = async () => {
  if (!isNotificationSupported()) {
    console.log('❌ This browser does not support notifications');
    return false;
  }

  try {
    if (Notification.permission === 'granted') {
      console.log('✅ Notification permission already granted');
      return true;
    }

    if (Notification.permission === 'denied') {
      console.log('❌ Notification permission denied by user');
      toast.error('Notifications are blocked. Please enable them in browser settings.');
      return false;
    }

    const permission = await Notification.requestPermission();
    const granted = permission === 'granted';

    if (granted) {
      console.log('✅ Notification permission granted');
      toast.success('Notifications enabled successfully!');
    } else {
      console.log('❌ Notification permission denied');
      toast.error('Notification permission denied');
    }

    return granted;
  } catch (error) {
    console.error('❌ Error requesting notification permission:', error);
    return false;
  }
};

export const registerServiceWorker = async () => {
  if (!('serviceWorker' in navigator)) {
    console.log('❌ Service Worker not supported');
    return null;
  }

  try {
    const registration = await navigator.serviceWorker.register('/service-worker.js', {
      scope: '/'
    });

    console.log('✅ Service Worker registered:', registration.scope);

    await navigator.serviceWorker.ready;
    console.log('✅ Service Worker is ready');

    return registration;
  } catch (error) {
    console.error('❌ Service Worker registration failed:', error);
    toast.error('Failed to enable notifications');
    return null;
  }
};

export const getVapidPublicKey = async () => {
  try {
    const response = await api.get('/push/vapid-public-key');
    return response.data.publicKey;
  } catch (error) {
    console.error('❌ Failed to get VAPID key:', error);
    return null;
  }
};

export const urlBase64ToUint8Array = (base64String) => {
  const padding = '='.repeat((4 - base64String.length % 4) % 4);
  const base64 = (base64String + padding)
    .replace(/\-/g, '+')
    .replace(/_/g, '/');

  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);

  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
};

export const subscribeUserToPush = async () => {
  if (!isNotificationSupported()) {
    console.log('❌ Push notifications not supported');
    return false;
  }

  try {
    const token = localStorage.getItem('token');
    if (!token) {
      console.log('❌ User not logged in');
      return false;
    }

    const registration = await navigator.serviceWorker.ready;

    let subscription = await registration.pushManager.getSubscription();

    if (subscription) {
      console.log('✅ Already subscribed to push notifications');
      return true;
    }

    const vapidPublicKey = await getVapidPublicKey();
    if (!vapidPublicKey) {
      console.log('❌ Failed to get VAPID public key');
      return false;
    }

    const convertedVapidKey = urlBase64ToUint8Array(vapidPublicKey);

    subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: convertedVapidKey
    });

    console.log('✅ Successfully subscribed to push notifications');

    const response = await api.post('/push/subscribe', {
      subscription: JSON.parse(JSON.stringify(subscription))
    });

    if (response.data.success) {
      console.log('✅ Push subscription saved to server');
      return true;
    } else {
      console.log('❌ Failed to save push subscription');
      return false;
    }
  } catch (error) {
    console.error('❌ Failed to subscribe to push:', error);

    if (error.name === 'NotAllowedError') {
      toast.error('Notification permission denied');
    } else if (error.name === 'AbortError') {
      toast.error('Subscription request aborted');
    } else {
      toast.error('Failed to enable notifications');
    }

    return false;
  }
};

export const unsubscribeUserFromPush = async () => {
  try {
    const registration = await navigator.serviceWorker.ready;
    const subscription = await registration.pushManager.getSubscription();

    if (subscription) {
      await subscription.unsubscribe();
      console.log('✅ Successfully unsubscribed from push');

      await api.post('/push/unsubscribe');

      toast.success('Notifications disabled');
      return true;
    }
  } catch (error) {
    console.error('❌ Failed to unsubscribe:', error);
    toast.error('Failed to disable notifications');
    return false;
  }
};

export const checkPushSubscription = async () => {
  try {
    const registration = await navigator.serviceWorker.ready;
    const subscription = await registration.pushManager.getSubscription();
    return !!subscription;
  } catch (error) {
    console.error('❌ Failed to check subscription:', error);
    return false;
  }
};

export const initPushNotifications = async () => {
  if (!isNotificationSupported()) {
    console.log('❌ Push notifications not supported');
    return false;
  }

  try {
    await registerServiceWorker();

    if (Notification.permission === 'granted') {
      await subscribeUserToPush();
    }

    return true;
  } catch (error) {
    console.error('❌ Failed to initialize push notifications:', error);
    return false;
  }
};

export const sendTestNotification = async () => {
  try {
    const registration = await navigator.serviceWorker.ready;

    await registration.showNotification('🔔 Arthokori Test Notification', {
      body: 'This is a test notification from Arthokori',
      icon: '/icons/icon-192x192.png',
      badge: '/icons/badge-72x72.png',
      vibrate: [200, 100, 200],
      data: {
        url: '/',
        timestamp: Date.now(),
        test: true
      },
      requireInteraction: true,
      actions: [
        {
          action: 'view',
          title: '👁️ OK'
        }
      ]
    });

    console.log('✅ Test notification sent');
    toast.success('Test notification sent!');
    return true;
  } catch (error) {
    console.error('❌ Failed to send test notification:', error);
    toast.error('Failed to send test notification');
    return false;
  }
};