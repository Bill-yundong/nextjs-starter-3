const https = require('https');
const http = require('http');
const { ALL_PRODUCTS } = require('../data/products');

let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    console.log(`✅ ${name}`);
    passed++;
  } catch (error) {
    console.log(`❌ ${name}`);
    console.log(`   Error: ${error.message}`);
    failed++;
  }
}

function assert(condition, message) {
  if (!condition) {
    throw new Error(message || 'Assertion failed');
  }
}

async function checkImageUrl(url) {
  return new Promise((resolve) => {
    const client = url.startsWith('https') ? https : http;
    const req = client.request(url, { method: 'HEAD' }, (res) => {
      resolve(res.statusCode === 200);
    });
    req.on('error', () => resolve(false));
    req.setTimeout(5000, () => {
      req.destroy();
      resolve(false);
    });
    req.end();
  });
}

console.log('\n========== Bug修复验证测试 ==========\n');

(async () => {
  console.log('--- Bug 1: 商品图片URL验证 ---\n');
  
  const runningShoes = ALL_PRODUCTS.find(p => p.name === 'Running Shoes');
  
  test('Running Shoes 商品存在', () => {
    assert(runningShoes !== undefined, '找不到 Running Shoes 商品');
  });
  
  test('Running Shoes 图片URL不是无效URL', () => {
    assert(!runningShoes.image.includes('invalid-image-url'), '图片URL仍然包含无效路径');
  });
  
  test('Running Shoes 图片URL格式正确', () => {
    assert(runningShoes.image.startsWith('https://images.unsplash.com/photo-'), '图片URL格式不正确');
  });
  
  console.log('\n验证所有外部图片URL可访问性...\n');
  
  const externalImages = ALL_PRODUCTS.filter(p => p.image.startsWith('http'));
  let imageCheckResults = [];
  
  for (const product of externalImages) {
    const isValid = await checkImageUrl(product.image);
    imageCheckResults.push({ name: product.name, isValid });
    if (isValid) {
      console.log(`  ✅ ${product.name} - 图片可访问`);
    } else {
      console.log(`  ⚠️ ${product.name} - 图片可能不可访问 (网络原因或URL问题)`);
    }
  }
  
  const validImages = imageCheckResults.filter(r => r.isValid).length;
  console.log(`\n图片URL验证结果: ${validImages}/${externalImages.length} 可访问`);
  
  test('Running Shoes 图片URL格式有效', () => {
    const url = runningShoes.image;
    const validPattern = /^https:\/\/images\.unsplash\.com\/photo-\d+-\w+/;
    assert(validPattern.test(url), 'Running Shoes 图片URL格式无效');
  });

  console.log('\n--- Bug 2: 表单验证逻辑验证 ---\n');
  
  const fs = require('fs');
  const path = require('path');
  const checkoutPath = path.join(__dirname, '../pages/checkout.js');
  const checkoutContent = fs.readFileSync(checkoutPath, 'utf8');
  
  test('支付表单验证逻辑存在', () => {
    assert(checkoutContent.includes('if (!validatePayment()) return;'), '缺少正确的验证逻辑');
  });
  
  test('错误的验证代码已移除', () => {
    assert(!checkoutContent.includes('console.log(\'Validation result:\''), '错误的console.log验证代码仍存在');
    assert(!checkoutContent.includes('// Bug 4'), 'Bug注释仍存在');
  });
  
  test('validatePayment函数存在', () => {
    assert(checkoutContent.includes('const validatePayment = ()'), 'validatePayment函数不存在');
  });
  
  test('验证函数检查所有必填字段', () => {
    assert(checkoutContent.includes('cardNumber') && 
           checkoutContent.includes('cardName') && 
           checkoutContent.includes('expiryDate') && 
           checkoutContent.includes('cvv'), '验证函数未检查所有必填字段');
  });

  console.log('\n--- Bug 3: 通知组件定时器验证 ---\n');
  
  const layoutPath = path.join(__dirname, '../components/Layout.js');
  const layoutContent = fs.readFileSync(layoutPath, 'utf8');
  
  test('通知定时器逻辑存在', () => {
    assert(layoutContent.includes('setTimeout') && layoutContent.includes('REMOVE_NOTIFICATION'), '缺少定时器清理逻辑');
  });
  
  test('随机条件已移除', () => {
    assert(!layoutContent.includes('Math.random()'), '随机条件代码仍存在');
  });
  
  test('错误的shouldAutoDismiss逻辑已移除', () => {
    assert(!layoutContent.includes('shouldAutoDismiss'), 'shouldAutoDismiss逻辑仍存在');
  });
  
  test('Bug注释已移除', () => {
    assert(!layoutContent.includes('// Bug 5'), 'Bug注释仍存在');
  });
  
  test('定时器清理函数正确实现', () => {
    assert(layoutContent.includes('clearTimeout(timer)'), '缺少clearTimeout清理');
  });

  console.log('\n========== 测试报告 ==========\n');
  console.log(`总测试数: ${passed + failed}`);
  console.log(`通过: ${passed} ✅`);
  console.log(`失败: ${failed} ❌`);
  console.log(`通过率: ${((passed / (passed + failed)) * 100).toFixed(2)}%`);
  
  if (failed === 0) {
    console.log('\n🎉 所有Bug修复验证通过！');
    process.exit(0);
  } else {
    console.log('\n⚠️ 存在失败的测试');
    process.exit(1);
  }
})();
