import { User } from '../models/User.js';

export const generateAccountNo = async () => {
  const [top] = await User.aggregate([
    { $match: { accountNo: { $regex: /^\d+$/ } } },
    { $project: { n: { $toInt: '$accountNo' } } },
    { $sort: { n: -1 } },
    { $limit: 1 },
  ]);
  return String((top?.n || 0) + 1).padStart(4, '0');
};

export default generateAccountNo;
