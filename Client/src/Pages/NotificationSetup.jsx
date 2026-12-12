import { useState, useEffect } from 'react';
import {
  Bell,
  BellOff,
  CheckCircle,
  XCircle,
  Info,
  AlertCircle,
  Smartphone,
  Globe
} from 'lucide-react';
import {
  isNotificationSupported,
  requestNotificationPermission,
  subscribeUserToPush,
  unsubscribeUserFromPush,
  checkPushSubscription,
  sendTestNotification
} from '../services/pushNotification';
import toast from 'react-hot-toast';

export default function NotificationSetup({ user }) {
  const [isSupported, setIsSupported] = useState(true);
  const [isSubscribed, setIsSubscribed] = useState(false);
  const [permissionState, setPermissionState] = useState('default');
  const [loading, setLoading] = useState(false);
  const [showDetails, setShowDetails] = useState(false);

  useEffect(() => {
    checkSupport();
    if (user) {
      checkStatus();
    }
  }, [user]);

  const checkSupport = () => {
    const supported = isNotificationSupported();
    setIsSupported(supported);

    if (!supported) {
      console.log('❌ Push notifications not supported in this browser');
    }
  };

  const checkStatus = async () => {
    try {
      setPermissionState(Notification.permission);
      const subscribed = await checkPushSubscription();
      setIsSubscribed(subscribed);
    } catch (error) {
      console.error('Failed to check status:', error);
    }
  };

  const handleEnableNotifications = async () => {
    setLoading(true);

    try {
      const permissionGranted = await requestNotificationPermission();

      if (!permissionGranted) {
        setLoading(false);
        return;
      }

      const success = await subscribeUserToPush();

      if (success) {
        setIsSubscribed(true);
        setPermissionState('granted');
        toast.success('✅ Notifications enabled successfully!');
      } else {
        toast.error('Failed to enable notifications');
      }
    } catch (error) {
      console.error('Enable notifications error:', error);
      toast.error('Something went wrong');
    } finally {
      setLoading(false);
    }
  };

  const handleDisableNotifications = async () => {
    setLoading(true);

    try {
      const success = await unsubscribeUserFromPush();

      if (success) {
        setIsSubscribed(false);
        toast.success('Notifications disabled');
      }
    } catch (error) {
      console.error('Disable notifications error:', error);
      toast.error('Failed to disable notifications');
    } finally {
      setLoading(false);
    }
  };

  const handleTestNotification = async () => {
    await sendTestNotification();
  };

  const handleOpenBrowserSettings = () => {
    if (Notification.permission === 'denied') {
      toast.info('Please enable notifications in your browser settings');

      if (window.chrome) {
        window.open('chrome://settings/content/notifications');
      }
    }
  };

  if (!isSupported) {
    return (
      <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
        <div className="flex items-start">
          <div className="flex-shrink-0">
            <AlertCircle className="h-5 w-5 text-yellow-400" />
          </div>
          <div className="ml-3">
            <h3 className="text-sm font-medium text-yellow-800">
              Browser Not Supported
            </h3>
            <div className="mt-2 text-sm text-yellow-700">
              <p>
                Your browser does not support push notifications.
                Please use Chrome, Firefox, Edge, or Safari for the best experience.
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
      <div className="px-6 py-4 bg-gradient-to-r from-blue-50 to-indigo-50 border-b border-gray-200">
        <div className="flex items-center justify-between">
          <div className="flex items-center">
            <div className="p-2 bg-blue-600 rounded-lg mr-3">
              <Bell className="h-5 w-5 text-white" />
            </div>
            <div>
              <h3 className="text-lg font-semibold text-gray-900">
                Web Push Notifications
              </h3>
              <p className="text-sm text-gray-600">
                Get instant updates on your desktop
              </p>
            </div>
          </div>

          <div className="flex items-center">
            {isSubscribed ? (
              <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-green-100 text-green-800">
                <CheckCircle className="w-3 h-3 mr-1" />
                Enabled
              </span>
            ) : (
              <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-gray-100 text-gray-800">
                <XCircle className="w-3 h-3 mr-1" />
                Disabled
              </span>
            )}
          </div>
        </div>
      </div>

      <div className="px-6 py-4">
        <div className="mb-4">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm font-medium text-gray-700">
              Browser Permission:
            </span>
            <span className={`text-sm font-medium ${
              permissionState === 'granted' ? 'text-green-600' :
              permissionState === 'denied' ? 'text-red-600' :
              'text-yellow-600'
            }`}>
              {permissionState === 'granted' ? '✅ Allowed' :
               permissionState === 'denied' ? '❌ Blocked' :
               '⏳ Not Requested'}
            </span>
          </div>

          {permissionState === 'denied' && (
            <button
              onClick={handleOpenBrowserSettings}
              className="text-xs text-blue-600 hover:text-blue-800 underline"
            >
              How to enable notifications?
            </button>
          )}
        </div>

        <div className="bg-gray-50 rounded-lg p-4 mb-4">
          <h4 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3">
            You'll receive notifications for:
          </h4>
          <ul className="space-y-2">
            <li className="flex items-center text-sm text-gray-700">
              <CheckCircle className="w-4 h-4 text-green-500 mr-2" />
              Transaction approvals & rejections
            </li>
            <li className="flex items-center text-sm text-gray-700">
              <CheckCircle className="w-4 h-4 text-green-500 mr-2" />
              Add money & withdrawal updates
            </li>
            <li className="flex items-center text-sm text-gray-700">
              <CheckCircle className="w-4 h-4 text-green-500 mr-2" />
              Profit/Loss additions
            </li>
            <li className="flex items-center text-sm text-gray-700">
              <CheckCircle className="w-4 h-4 text-green-500 mr-2" />
              Admin announcements
            </li>
            <li className="flex items-center text-sm text-gray-700">
              <CheckCircle className="w-4 h-4 text-green-500 mr-2" />
              Feedback replies
            </li>
          </ul>
        </div>

        <div className="flex flex-col sm:flex-row space-y-2 sm:space-y-0 sm:space-x-3">
          {isSubscribed ? (
            <>
              <button
                onClick={handleDisableNotifications}
                disabled={loading}
                className="flex-1 flex items-center justify-center px-4 py-2 border border-red-300 text-red-700 bg-red-50 hover:bg-red-100 rounded-lg text-sm font-medium transition disabled:opacity-50"
              >
                {loading ? (
                  <span className="animate-spin rounded-full h-4 w-4 border-b-2 border-red-700 mr-2" />
                ) : (
                  <BellOff className="w-4 h-4 mr-2" />
                )}
                Disable Notifications
              </button>

              <button
                onClick={handleTestNotification}
                className="flex-1 flex items-center justify-center px-4 py-2 border border-gray-300 text-gray-700 bg-white hover:bg-gray-50 rounded-lg text-sm font-medium transition"
              >
                <Bell className="w-4 h-4 mr-2" />
                Test Notification
              </button>
            </>
          ) : (
            <button
              onClick={handleEnableNotifications}
              disabled={loading || permissionState === 'denied'}
              className={`flex-1 flex items-center justify-center px-4 py-2 rounded-lg text-sm font-medium transition ${
                permissionState === 'denied'
                  ? 'bg-gray-100 text-gray-400 cursor-not-allowed'
                  : 'bg-blue-600 hover:bg-blue-700 text-white'
              }`}
            >
              {loading ? (
                <span className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2" />
              ) : (
                <Bell className="w-4 h-4 mr-2" />
              )}
              Enable Notifications
            </button>
          )}
        </div>

        <div className="mt-4 flex items-center text-xs text-gray-500">
          <Globe className="w-3 h-3 mr-1" />
          <span>Works on Chrome, Firefox, Edge, Safari</span>
        </div>

        <button
          onClick={() => setShowDetails(!showDetails)}
          className="mt-4 text-xs text-blue-600 hover:text-blue-800 flex items-center"
        >
          <Info className="w-3 h-3 mr-1" />
          {showDetails ? 'Hide details' : 'Show technical details'}
        </button>

        {showDetails && (
          <div className="mt-4 p-3 bg-gray-50 rounded-lg text-xs font-mono text-gray-600">
            <p>Browser: {navigator.userAgent}</p>
            <p>Service Worker: {navigator.serviceWorker ? '✅' : '❌'}</p>
            <p>Push Manager: {'PushManager' in window ? '✅' : '❌'}</p>
            <p>Permission: {Notification.permission}</p>
            <p>Subscribed: {isSubscribed ? 'Yes' : 'No'}</p>
          </div>
        )}
      </div>
    </div>
  );
}