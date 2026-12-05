#!/usr/bin/env node
/**
 * Best Buy provider — ugovor normalizacije i javnog odgovora (V2, EUR).
 *
 * Adapter je 2026-07-27 nadogradjen na V2: cijena se iz USD-a informativno
 * pretvara u EUR po referentnom tečaju ECB-a. Stari test (V1, samo USD) nije
 * se izvršavao nigdje pa je zaostao. Test sada prati V2 ugovor i ne dira
 * mrežu: tečaj se predaje kroz `EUR_USD_REFERENCE_RATE`.
 */
import assert from 'node:assert/strict';
import {handleBestBuyProvider,normalizeBestBuyProduct,VERSION} from '../src/bestbuy-provider-adapter-v1.js';

const FX={rate:1.1377,date:'2026-07-24',source:'ECB fallback reference rate'};
const ENV={BESTBUY_MODE:'review',EUR_USD_REFERENCE_RATE:String(FX.rate)};

const normalized=normalizeBestBuyProduct({sku:1234567,name:'Test Laptop',manufacturer:'Test Brand',salePrice:999.99,onlineAvailability:true,categoryPath:[{name:'Computers'},{name:'Laptops'}]},FX);
assert.equal(normalized.sku,'BBY-1234567');
assert.equal(normalized.currency,'EUR');
assert.equal(normalized.sourceCurrency,'USD');
assert.equal(normalized.priceUsd,999.99);
assert.equal(normalized.priceEur,Math.round((999.99/FX.rate)*100)/100);
assert.equal(normalized.fxRate,FX.rate);
assert.equal(normalized.market,'US');
assert.match(normalized.legalNote,/ECB-a/i);
assert.equal(normalized.availability,'in_stock');

const withoutPrice=normalizeBestBuyProduct({sku:7654321,name:'Test Monitor'},FX);
assert.equal(withoutPrice.priceEur,null);
assert.equal(withoutPrice.priceNote,'Cijena na upit');

const mockResponse=await handleBestBuyProvider(new Request('https://gnk-asg.hr/api/commerce/bestbuy/products?q=laptop'),ENV);
assert.equal(mockResponse.status,200);
const mockBody=await mockResponse.json();
assert.equal(mockBody.mode,'mock-review');
assert.ok(mockBody.products.length>=2);
assert.ok(mockBody.products.every(product=>product.currency==='EUR'&&typeof product.priceUsd==='number'&&product.market==='US'));

const pendingResponse=await handleBestBuyProvider(new Request('https://gnk-asg.hr/api/commerce/bestbuy/products'),{});
assert.equal(pendingResponse.status,503);
const pendingText=await pendingResponse.text();
assert.doesNotMatch(pendingText,/apiKey/i);
assert.doesNotMatch(pendingText,/BESTBUY_API_KEY\s*[:=]\s*[^"\s]+/i);

const invalidSku=await handleBestBuyProvider(new Request('https://gnk-asg.hr/api/commerce/bestbuy/product/not-a-sku'),ENV);
assert.equal(invalidSku.status,400);
console.log('Best Buy provider contract OK:',VERSION);
