const Invoice = require('../models/Invoice');
const Email = require('../models/Email');
const Campaign = require('../models/Campaign');
const SocialAccount = require('../models/SocialAccount');

// Get dashboard statistics
exports.getStats = async (req, res) => {
  try {
    const userId = req.user.id;
    
    // Get invoice stats
    const invoiceStats = await Invoice.aggregate([
      { $match: { userId: mongoose.Types.ObjectId(userId) } },
      { $group: {
        _id: '$status',
        count: { $sum: 1 },
        totalAmount: { $sum: '$total' }
      }}
    ]);
    
    // Get email stats
    const emailStats = await Email.aggregate([
      { $match: { userId: mongoose.Types.ObjectId(userId) } },
      { $group: {
        _id: '$category',
        count: { $sum: 1 }
      }}
    ]);
    
    // Get campaign stats
    const campaignStats = await Campaign.aggregate([
      { $match: { userId: mongoose.Types.ObjectId(userId) } },
      { $group: {
        _id: '$status',
        count: { $sum: 1 },
        totalBudget: { $sum: '$budget' },
        totalSpend: { $sum: '$spend' }
      }}
    ]);
    
    // Get social account stats
    const socialAccountCount = await SocialAccount.countDocuments({ 
      userId, 
      isActive: true 
    });
    
    // Format the response
    const stats = {
      invoices: {
        total: invoiceStats.reduce((sum, item) => sum + item.count, 0),
        byStatus: invoiceStats.reduce((obj, item) => {
          obj[item._id] = { count: item.count, amount: item.totalAmount };
          return obj;
        }, {})
      },
      emails: {
        total: emailStats.reduce((sum, item) => sum + item.count, 0),
        byCategory: emailStats.reduce((obj, item) => {
          obj[item._id] = item.count;
          return obj;
        }, {})
      },
      campaigns: {
        total: campaignStats.reduce((sum, item) => sum + item.count, 0),
        byStatus: campaignStats.reduce((obj, item) => {
          obj[item._id] = { 
            count: item.count, 
            budget: item.totalBudget, 
            spend: item.totalSpend 
          };
          return obj;
        }, {})
      },
      socialAccounts: socialAccountCount
    };
    
    res.status(200).json({
      success: true,
      data: stats
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// Get performance data for charts
exports.getPerformanceData = async (req, res) => {
  try {
    const userId = req.user.id;
    const { period = '30days' } = req.query;
    
    // Calculate date range based on period
    const startDate = new Date();
    if (period === '7days') {
      startDate.setDate(startDate.getDate() - 7);
    } else if (period === '30days') {
      startDate.setDate(startDate.getDate() - 30);
    } else if (period === '90days') {
      startDate.setDate(startDate.getDate() - 90);
    } else {
      startDate.setDate(startDate.getDate() - 30); // Default to 30 days
    }
    
    // Get campaign performance data
    const campaignPerformance = await Campaign.aggregate([
      { 
        $match: { 
          userId: mongoose.Types.ObjectId(userId),
          startDate: { $gte: startDate }
        }
      },
      {
        $group: {
          _id: {
            $dateToString: { format: "%Y-%m-%d", date: "$startDate" }
          },
          impressions: { $sum: "$impressions" },
          clicks: { $sum: "$clicks" },
          conversions: { $sum: "$conversions" },
          spend: { $sum: "$spend" }
        }
      },
      { $sort: { _id: 1 } }
    ]);
    
    // Get social media engagement data
    const socialEngagement = await SocialPost.aggregate([
      { 
        $match: { 
          userId: mongoose.Types.ObjectId(userId),
          publishedAt: { $gte: startDate }
        }
      },
      {
        $lookup: {
          from: 'socialaccounts',
          localField: 'accountId',
          foreignField: '_id',
          as: 'account'
        }
      },
      {
        $group: {
          _id: '$account.platform',
          engagements: { $sum: '$engagements' },
          reach: { $sum: '$reach' },
          posts: { $sum: 1 }
        }
      }
    ]);
    
    res.status(200).json({
      success: true,
      data: {
        campaignPerformance,
        socialEngagement
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};