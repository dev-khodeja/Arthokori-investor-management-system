import webpush from '../config/push.js';
import { User } from '../models/User.js';

export const sendPushToUser = async (accountNo, notification) => {
  try {
    const user = await User.findOne({ accountNo });
    if (user?.pushSubscription && process.env.VAPID_PUBLIC_KEY) {
      await webpush.sendNotification(user.pushSubscription, JSON.stringify(notification));
    }
  } catch (err) {
    if (err.statusCode === 410) {
      await User.updateOne({ accountNo }, { $set: { pushSubscription: null } });
    }
  }
};

export default sendPushToUser;
