#!/usr/bin/env node
import assert from 'node:assert/strict';
import { parseFeed, hasDuplicatedImageScheme, clearMalformedImage } from '../apps/region/engine/feed.mjs';

const broken = 'https://nation.africahttps//nation.africa/resource/image/example.jpg';
const alternate = 'https://nation.africa/resource/image/alternate.jpg';
const parsed = (images) => parseFeed('<rss><channel><item><title>Fixture</title><link>https://nation.africa/story</link>' + images + '</item></channel></rss>', { base: 'https://nation.africa/feed' })[0];
assert.equal(hasDuplicatedImageScheme(broken), true);
assert.equal(hasDuplicatedImageScheme('https://nation.africahttps//www.monitor.co.ug/resource/photo.jpg'), true);
assert.equal(hasDuplicatedImageScheme(alternate), false);
assert.equal(hasDuplicatedImageScheme('https://example.com/image.jpg?url=https://another.example/'), false);
assert.equal(parsed('<media:content url="' + broken + '"/>').image, '');
assert.equal(parsed('<media:content url="' + broken + '"/><media:thumbnail url="' + alternate + '"/>').image, alternate);
assert.equal(parsed('<media:content url="/resource/image/relative.jpg"/>').image, 'https://nation.africa/resource/image/relative.jpg');
assert.equal(parsed('<media:content url="//nation.africa/resource/image/relative.jpg"/>').image, 'https://nation.africa/resource/image/relative.jpg');
const item = { slug: 'fixture', url: 'https://nation.africa/story', date: '2026-12-01', image: broken };
assert.deepEqual(clearMalformedImage(item), { ...item, image: '' });
assert.equal(item.image, broken);
const valid = { ...item, image: alternate };
assert.equal(clearMalformedImage(valid), valid);
assert.equal(clearMalformedImage({ image: '' }).image, '');
console.log('12 regional malformed image assertions passed');
