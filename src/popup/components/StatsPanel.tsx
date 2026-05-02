import React from 'react';
import { FundData } from '../../types/fund';
import { formatCurrency, formatPercent, getGrowthColor } from '../../utils/formatter';

interface StatsPanelProps {
  funds: FundData[];
}

const StatsPanel: React.FC<StatsPanelProps> = ({ funds }) => {
  // 计算总持仓金额
  const totalAssets = funds.reduce((sum, fund) => sum + fund.totalValue, 0);

  // 计算总盈亏（只有有成本价的基金才计算）
  const totalProfitLoss = funds.reduce((sum, fund) => {
    if (fund.costPrice) {
      return sum + fund.profitLoss;
    }
    return sum;
  }, 0);

  // 计算日收益汇总（基于日涨幅）
  const dailyProfitLoss = funds.reduce((sum, fund) => {
    // 日收益 = 持仓金额 * 日涨幅 / 100
    return sum + (fund.totalValue * fund.dailyGrowth / 100);
  }, 0);

  // 计算总收益率（基于有成本价的基金）
  const totalCost = funds.reduce((sum, fund) => {
    if (fund.costPrice) {
      return sum + (fund.costPrice * fund.shares);
    }
    return sum;
  }, 0);
  const totalProfitRate = totalCost > 0 ? (totalProfitLoss / totalCost) * 100 : 0;

  return (
    <div className="stats-panel">
      <div className="stats-row">
        <div className="stat-item">
          <span className="stat-label">总持仓</span>
          <span className="stat-value">{formatCurrency(totalAssets)}</span>
        </div>
      </div>

      <div className="stats-row">
        <div className="stat-item">
          <span className="stat-label">总盈亏</span>
          <span 
            className="stat-value" 
            style={{ color: getGrowthColor(totalProfitLoss) }}
          >
            {formatCurrency(totalProfitLoss)}
            {totalProfitRate !== 0 && (
              <span className="stat-rate">({formatPercent(totalProfitRate)})</span>
            )}
          </span>
        </div>

        <div className="stat-item">
          <span className="stat-label">日收益</span>
          <span 
            className="stat-value" 
            style={{ color: getGrowthColor(dailyProfitLoss) }}
          >
            {formatCurrency(dailyProfitLoss)}
          </span>
        </div>
      </div>
    </div>
  );
};

export default StatsPanel;
