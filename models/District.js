// 5. districts – District geographical boundaries (Module A)
const mongoose = require('mongoose');
const { geoPolygonSchema } = require('./geoSchemas');

const districtSchema = new mongoose.Schema(
  {
    districtName: { type: String, required: true, trim: true },
    state: { type: String, required: true, trim: true },
    districtCode: { type: String, required: true, unique: true, trim: true },
    boundary: { type: geoPolygonSchema, required: true },
    areaSqKm: { type: Number, required: true },
    dataSource: { type: String, default: 'Survey of India / Census GeoJSON' }
  },
  { timestamps: true, collection: 'districts' }
);

districtSchema.index({ boundary: '2dsphere' });

module.exports = mongoose.model('District', districtSchema);
