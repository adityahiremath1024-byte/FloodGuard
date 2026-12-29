// ========================================================
// FloodGuard - Shared GeoJSON Sub-Schemas
// Rule: GeoJSON coordinates MUST always be [longitude, latitude]
// ========================================================

const mongoose = require('mongoose');

const geoPointSchema = new mongoose.Schema(
  {
    type: {
      type: String,
      enum: ['Point'],
      default: 'Point',
      required: true
    },
    coordinates: {
      type: [Number], // [longitude, latitude]
      required: true,
      validate: {
        validator: (v) => Array.isArray(v) && v.length === 2 && v[0] >= -180 && v[0] <= 180 && v[1] >= -90 && v[1] <= 90,
        message: 'GeoJSON Point coordinates must be [longitude, latitude]'
      }
    }
  },
  { _id: false }
);

const geoPolygonSchema = new mongoose.Schema(
  {
    type: {
      type: String,
      enum: ['Polygon', 'MultiPolygon'],
      default: 'Polygon',
      required: true
    },
    coordinates: {
      type: Array,
      required: true
    }
  },
  { _id: false }
);

const geoLineStringSchema = new mongoose.Schema(
  {
    type: {
      type: String,
      enum: ['LineString'],
      default: 'LineString',
      required: true
    },
    coordinates: {
      type: [[Number]], // [[lng, lat], ...]
      required: true
    }
  },
  { _id: false }
);

module.exports = {
  geoPointSchema,
  geoPolygonSchema,
  geoLineStringSchema
};
