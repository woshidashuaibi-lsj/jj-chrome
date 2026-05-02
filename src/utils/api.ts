import { FundRealTimeData } from '../types/fund';

// 通过 Service Worker 代理网络请求（避免 CORS 限制）
async function fetchViaBackgroundWorker(url: string): Promise<string> {
  return new Promise((resolve, reject) => {
    chrome.runtime.sendMessage(
      { action: 'fetchUrl', url },
      (response) => {
        if (chrome.runtime.lastError) {
          reject(new Error(chrome.runtime.lastError.message));
        } else if (response?.success) {
          resolve(response.data);
        } else {
          reject(new Error(response?.error || 'Unknown error'));
        }
      }
    );
  });
}

// 解析JSONP响应格式（天天基金）
// 输入: jsonpgz({...}) 或 jsonpgz(); 
// 输出: {...}
function parseJSONP(text: string): any {
  try {
    // 处理空响应
    if (!text || text.trim() === '' || text === 'jsonpgz();') {
      throw new Error('Empty JSONP response');
    }

    // 提取 jsonpgz(...) 中的JSON部分，使用贪心匹配到最后一个 )
    let match = text.match(/jsonpgz\((.*)\);\s*$/);
    if (!match) {
      // 尝试不带分号的格式
      match = text.match(/jsonpgz\((.*)\)\s*$/);
    }
    if (!match || !match[1]) {
      // 最后尝试查找任何 jsonpgz( 之后的内容
      const startIdx = text.indexOf('jsonpgz(');
      if (startIdx === -1) {
        throw new Error('No jsonpgz found in response');
      }
      const jsonStr = text.substring(startIdx + 8); // "jsonpgz(".length = 8
      const endIdx = jsonStr.lastIndexOf(')');
      if (endIdx === -1) {
        throw new Error('Invalid JSONP format - no closing parenthesis');
      }
      return JSON.parse(jsonStr.substring(0, endIdx));
    }
    
    return JSON.parse(match[1]);
  } catch (error) {
    console.error('Failed to parse JSONP:', error, 'Text:', text.substring(0, 100));
    throw error;
  }
}

// 从东方财富API获取基金数据（备选方案1）
async function fetchFromEastMoney(code: string): Promise<FundRealTimeData> {
  try {
    // 东方财富 API 格式: http://fundgz.1234567.com.cn/js/code.js
    // 但使用不同的域名备选
    const urls = [
      `https://fundgz.1234567.com.cn/js/${code}.js`,
      `http://fundgz.1234567.com.cn/js/${code}.js`,
      // 另一个东方财富 API 端点
      `https://fund.1234567.com.cn/js/${code}.js`
    ];
    
    for (const url of urls) {
      try {
        // 通过 Service Worker 代理请求
        const text = await fetchViaBackgroundWorker(url);
        console.log(`EastMoney Response for ${code} from ${url}:`, text.substring(0, 150));
        
        if (!text || text.trim() === '' || text === 'jsonpgz();') {
          continue;
        }
        
        const data = parseJSONP(text);
        
        let netValue = 0;
        let dailyGrowth = 0;
        let estimatedValue = 0;
        
        if (Array.isArray(data.alldata) && data.alldata.length > 0) {
          const latestData = data.alldata[0];
          netValue = parseFloat(latestData[1] || 0);
          dailyGrowth = parseFloat(latestData[2] || 0);
          estimatedValue = parseFloat(data.per || netValue);
        } else {
          netValue = parseFloat(data.dwjz || data.gsz || 0);
          dailyGrowth = parseFloat(data.gszzl || data.jzzzl || 0);
          estimatedValue = parseFloat(data.gsz || netValue);
        }
        
        if (netValue > 0 || estimatedValue > 0) {
          console.log(`✓ EastMoney success for ${code}`);
          return {
            code: data.fundcode || code,
            name: data.name || '未知基金',
            netValue,
            estimatedValue: estimatedValue || netValue,
            dailyGrowth
          };
        }
      } catch (e) {
        continue;
      }
    }
    
    throw new Error('All EastMoney URLs failed');
  } catch (error) {
    console.log(`EastMoney fetch failed for ${code}:`, (error as Error).message);
    throw error;
  }
}

// 从天天基金API获取基金数据（主要方案）
async function fetchFromTianTianFund(code: string): Promise<FundRealTimeData> {
  const urls = [
    `https://fundgz.1234567.com.cn/js/${code}.js`,
    `http://fundgz.1234567.com.cn/js/${code}.js`
  ];
  
  let lastError: Error | null = null;
  
  for (const url of urls) {
    try {
      // 通过 Service Worker 代理请求
      const text = await fetchViaBackgroundWorker(url);
      
      // 检查响应是否为空
      if (!text || text.trim() === '' || text === 'jsonpgz();') {
        console.log(`⚠️ Empty response for ${code} from TianTianFund`);
        throw new Error('Empty response');
      }
      
      const data = parseJSONP(text);
    
      let netValue = 0;
      let dailyGrowth = 0;
      let estimatedValue = 0;
      
      // 尝试格式1：alldata
      if (Array.isArray(data.alldata) && data.alldata.length > 0) {
        const latestData = data.alldata[0];
        netValue = parseFloat(latestData[1] || 0);
        dailyGrowth = parseFloat(latestData[2] || 0);
        estimatedValue = parseFloat(data.per || netValue);
      } else {
        // 尝试格式2：直接字段
        netValue = parseFloat(data.dwjz || data.gsz || 0);
        dailyGrowth = parseFloat(data.gszzl || data.jzzzl || 0);
        estimatedValue = parseFloat(data.gsz || netValue);
      }
      
      if (netValue > 0 || estimatedValue > 0) {
        console.log(`✓ TianTianFund success for ${code}`);
        return {
          code: data.fundcode || code,
          name: data.name || '未知基金',
          netValue,
          estimatedValue: estimatedValue || netValue,
          dailyGrowth
        };
      }
    } catch (error) {
      lastError = error as Error;
      console.log(`TianTianFund failed for ${code} from ${url}:`, (error as Error).message);
      continue;
    }
  }
  
  throw lastError || new Error(`TianTianFund failed for ${code}`);
}

// 从新浪财经API获取基金数据（备选方案1）
async function fetchFromSinaFinance(code: string): Promise<FundRealTimeData> {
  try {
    // 新浪财经 API 格式: https://hq.sinajs.cn/?list=fund_code
    const url = `https://hq.sinajs.cn/?list=of_${code}`;
    const text = await fetchViaBackgroundWorker(url);
    
    console.log(`Sina Response for ${code}:`, text.substring(0, 150));
    
    // 新浪财经返回格式: var hq_str_of_code="基金代码,基金名称,净值,日涨幅";
    const match = text.match(/var hq_str_of_(\w+)="([^"]+)"/);
    if (!match || !match[2]) {
      throw new Error('Invalid Sina response format');
    }
    
    const parts = match[2].split(',');
    if (parts.length < 3) {
      throw new Error('Insufficient fields in Sina response');
    }
    
    const netValue = parseFloat(parts[3] || '0');
    const dailyGrowth = parseFloat(parts[4] || '0');
    
    if (netValue === 0) {
      throw new Error('Invalid net value');
    }
    
    console.log(`✓ Sina success for ${code}`);
    return {
      code: code,
      name: parts[1] || '未知基金',
      netValue,
      estimatedValue: netValue,
      dailyGrowth
    };
  } catch (error) {
    console.log(`Sina failed for ${code}:`, (error as Error).message);
    throw error;
  }
}

// 从天天基金网页 API 获取基金数据（备选方案2）
async function fetchFromTianTianWeb(code: string): Promise<FundRealTimeData> {
  try {
    // 天天基金网页版本的API接口
    const url = `https://fundgz.1234567.com.cn/js/005/006327/flindsearch.aspx?fundcode=${code}`;
    const text = await fetchViaBackgroundWorker(url);
    
    console.log(`TianTianWeb Response for ${code}:`, text.substring(0, 200));
    
    // 尝试多种解析方式
    if (text.includes('dwjz')) {
      const data = parseJSONP(text);
      const netValue = parseFloat(data.dwjz || data.gsz || 0);
      const dailyGrowth = parseFloat(data.gszzl || data.jzzzl || 0);
      
      if (netValue > 0) {
        console.log(`✓ TianTianWeb success for ${code}`);
        return {
          code: data.fundcode || code,
          name: data.name || '未知基金',
          netValue,
          estimatedValue: parseFloat(data.gsz || netValue),
          dailyGrowth
        };
      }
    }
    
    throw new Error('No valid data in response');
  } catch (error) {
    console.log(`TianTianWeb failed for ${code}:`, (error as Error).message);
    throw error;
  }
}

// 从天天基金 GetFundList API 获取数据（备选方案3）
async function fetchFromTianTianList(code: string): Promise<FundRealTimeData> {
  try {
    // 另一个天天基金 API 端点
    const url = `http://fundgz.1234567.com.cn/gj_interface/get_fund_info?fund_code=${code}`;
    const text = await fetchViaBackgroundWorker(url);
    
    console.log(`TianTianList Response for ${code}:`, text.substring(0, 200));
    
    // 尝试解析 JSON
    let data;
    try {
      data = JSON.parse(text);
    } catch {
      // 可能是 JSONP
      data = parseJSONP(text);
    }
    
    let netValue = 0;
    let dailyGrowth = 0;
    
    if (Array.isArray(data)) {
      if (data.length > 0) {
        const fundData = data[0];
        netValue = parseFloat(fundData.dwjz || fundData.gsz || fundData.netValue || 0);
        dailyGrowth = parseFloat(fundData.gszzl || fundData.jzzzl || fundData.dailyGrowth || 0);
      }
    } else if (typeof data === 'object' && data !== null) {
      netValue = parseFloat(data.dwjz || data.gsz || data.netValue || 0);
      dailyGrowth = parseFloat(data.gszzl || data.jzzzl || data.dailyGrowth || 0);
    }
    
    if (netValue > 0) {
      console.log(`✓ TianTianList success for ${code}`);
      return {
        code: data.fundcode || data.code || code,
        name: data.name || data.fundName || '未知基金',
        netValue,
        estimatedValue: parseFloat(data.gsz || data.estimatedValue || netValue),
        dailyGrowth
      };
    }
    
    throw new Error('No valid data');
  } catch (error) {
    console.log(`TianTianList failed for ${code}:`, (error as Error).message);
    throw error;
  }
}

// 从投资理财网 API 获取数据（备选方案4）
async function fetchFromLiCaiWang(code: string): Promise<FundRealTimeData> {
  try {
    // 投资理财网 API
    const url = `https://www.licaiwang.net/api/fund/realtime.ashx?fundcode=${code}`;
    const text = await fetchViaBackgroundWorker(url);
    
    console.log(`LiCaiWang Response for ${code}:`, text.substring(0, 200));
    
    let data;
    try {
      data = JSON.parse(text);
    } catch {
      data = parseJSONP(text);
    }
    
    if (data.code === 0 || data.success) {
      const fundData = data.data || data;
      const netValue = parseFloat(fundData.dwjz || fundData.gsz || fundData.netValue || 0);
      const dailyGrowth = parseFloat(fundData.gszzl || fundData.jzzzl || fundData.dailyGrowth || 0);
      
      if (netValue > 0) {
        console.log(`✓ LiCaiWang success for ${code}`);
        return {
          code: fundData.fundcode || fundData.code || code,
          name: fundData.name || fundData.fundName || '未知基金',
          netValue,
          estimatedValue: parseFloat(fundData.gsz || fundData.estimatedValue || netValue),
          dailyGrowth
        };
      }
    }
    
    throw new Error('Invalid response');
  } catch (error) {
    console.log(`LiCaiWang failed for ${code}:`, (error as Error).message);
    throw error;
  }
}

// 从网易基金网 API 获取数据（备选方案5）
async function fetchFromNeteaseFund(code: string): Promise<FundRealTimeData> {
  try {
    // 网易基金 API
    const url = `https://api.fund.163.com/fund/info.do?fundCode=${code}`;
    const text = await fetchViaBackgroundWorker(url);
    
    console.log(`NeteaseFund Response for ${code}:`, text.substring(0, 200));
    
    let data;
    try {
      data = JSON.parse(text);
    } catch {
      data = parseJSONP(text);
    }
    
    // 网易API通常返回数组或 {errCode: 0, data: {...}}
    const fundData = Array.isArray(data) ? data[0] : (data.data || data);
    
    if (fundData) {
      const netValue = parseFloat(fundData.dwjz || fundData.gsz || fundData.netValue || fundData.unitNetWorth || 0);
      const dailyGrowth = parseFloat(fundData.gszzl || fundData.jzzzl || fundData.dailyGrowth || fundData.dayGrowthRate || 0);
      
      if (netValue > 0) {
        console.log(`✓ NeteaseFund success for ${code}`);
        return {
          code: fundData.fundcode || fundData.code || code,
          name: fundData.name || fundData.fundName || fundData.shortName || '未知基金',
          netValue,
          estimatedValue: parseFloat(fundData.gsz || fundData.estimatedValue || fundData.estimatedUnitWorth || netValue),
          dailyGrowth
        };
      }
    }
    
    throw new Error('No valid data');
  } catch (error) {
    console.log(`NeteaseFund failed for ${code}:`, (error as Error).message);
    throw error;
  }
}

// 主函数：尝试多个数据源
export async function fetchFundData(code: string): Promise<FundRealTimeData> {
  const dataSources = [
    { name: 'TianTianFund', fetch: () => fetchFromTianTianFund(code) },
    { name: 'TianTianWeb', fetch: () => fetchFromTianTianWeb(code) },
    { name: 'TianTianList', fetch: () => fetchFromTianTianList(code) },
    { name: 'NeteaseFund', fetch: () => fetchFromNeteaseFund(code) },
    { name: 'LiCaiWang', fetch: () => fetchFromLiCaiWang(code) },
    { name: 'EastMoney', fetch: () => fetchFromEastMoney(code) },
    { name: 'Sina', fetch: () => fetchFromSinaFinance(code) }
  ];

  for (const source of dataSources) {
    try {
      console.log(`📡 Trying ${source.name} for fund ${code}...`);
      const result = await source.fetch();
      console.log(`✅ ${source.name} success for ${code}! Using: ${source.name}`);
      return result;
    } catch (error) {
      console.warn(`❌ ${source.name} failed for ${code}:`, (error as Error).message);
      continue;
    }
  }

  throw new Error(`All data sources failed for fund ${code}`);
}

// 批量获取多个基金数据
export async function fetchMultipleFunds(codes: string[]): Promise<PromiseSettledResult<FundRealTimeData>[]> {
  return Promise.allSettled(codes.map(code => fetchFundData(code)));
}
