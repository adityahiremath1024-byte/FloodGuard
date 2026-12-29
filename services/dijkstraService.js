// ========================================================
// FloodGuard - Server-Side Dijkstra Evacuation Routing
// Blueprint Reference: Section 3 & Section 12.3
// Uses roadnodes, roadedges, roadconditions & resources
// ========================================================

const { RoadNode, RoadEdge, RoadCondition, Resource } = require('../models');

function haversineMeters(lat1, lon1, lat2, lon2) {
  const R = 6371000;
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function findNearestNode(nodes, lat, lng) {
  let best = null;
  let bestDist = Infinity;
  for (const node of nodes) {
    const d = haversineMeters(lat, lng, node.latitude, node.longitude);
    if (d < bestDist) {
      bestDist = d;
      best = node;
    }
  }
  return best;
}

/**
 * Computes safest or shortest evacuation path from (originLat, originLng) to destinationResourceId.
 */
async function calculateEvacuationRoute({ district, originLat, originLng, destinationResourceId, mode = 'safest' }) {
  // 1. Verify destination availability before route calculation (Section 3.3)
  const destination = await Resource.findById(destinationResourceId);
  if (!destination) {
    return { isFeasible: false, reason: 'Selected destination was not found.' };
  }
  if (destination.verificationStatus !== 'verified' || destination.operationalStatus !== 'operational') {
    return {
      isFeasible: false,
      reason: `Destination "${destination.resourceName}" is currently ${destination.operationalStatus} and cannot be recommended.`
    };
  }

  // 2. Load road network and latest road conditions
  const [nodes, edges, latestConditions] = await Promise.all([
    RoadNode.find({ district }).lean(),
    RoadEdge.find({ district }).populate('roadConditionId').lean(),
    RoadCondition.find({ district }).sort({ lastCheckedAt: -1 }).lean()
  ]);

  const lastCheckedAt = latestConditions.length > 0 ? latestConditions[0].lastCheckedAt : new Date();

  if (!nodes.length || !edges.length) {
    return {
      isFeasible: false,
      lastCheckedAt,
      reason: 'No road-network graph is loaded for this district yet.'
    };
  }

  const [destLng, destLat] = destination.location.coordinates;
  const startNode = findNearestNode(nodes, originLat, originLng);
  const targetNode = findNearestNode(nodes, destLat, destLng);

  if (!startNode || !targetNode) {
    return { isFeasible: false, lastCheckedAt, reason: 'Could not snap origin or destination to road network.' };
  }

  // 3. Build adjacency graph, excluding confirmed flooded or closed roads (Section 3.3)
  const adj = new Map();
  for (const n of nodes) adj.set(n._id.toString(), []);

  let blockedCount = 0;
  for (const edge of edges) {
    const cond = edge.roadConditionId?.condition;
    const isBlocked = edge.isBlocked || cond === 'closed' || cond === 'flooded';
    if (isBlocked) {
      blockedCount++;
      continue;
    }

    let cost = edge.distanceMeters;
    if (mode === 'safest') {
      const riskMultiplier = 1 + (edge.riskFactor || 0) * 3.5;
      const elevMultiplier = edge.elevationMeters < 750 ? 1.8 : 0.85;
      cost = edge.distanceMeters * riskMultiplier * elevMultiplier;
    }

    const u = edge.startNode.toString();
    const v = edge.endNode.toString();
    if (adj.has(u) && adj.has(v)) {
      adj.get(u).push({ to: v, cost, edge });
      adj.get(v).push({ to: u, cost, edge });
    }
  }

  // 4. Run Dijkstra's algorithm
  const dist = new Map();
  const prev = new Map();
  const prevEdge = new Map();
  const unvisited = new Set();

  for (const n of nodes) {
    const id = n._id.toString();
    dist.set(id, Infinity);
    unvisited.add(id);
  }

  const startId = startNode._id.toString();
  const targetId = targetNode._id.toString();
  dist.set(startId, 0);

  while (unvisited.size > 0) {
    let curr = null;
    let best = Infinity;
    for (const id of unvisited) {
      const d = dist.get(id);
      if (d < best) {
        best = d;
        curr = id;
      }
    }

    if (curr === null || best === Infinity || curr === targetId) break;
    unvisited.delete(curr);

    for (const neighbor of adj.get(curr) || []) {
      if (!unvisited.has(neighbor.to)) continue;
      const alt = best + neighbor.cost;
      if (alt < dist.get(neighbor.to)) {
        dist.set(neighbor.to, alt);
        prev.set(neighbor.to, curr);
        prevEdge.set(neighbor.to, neighbor.edge);
      }
    }
  }

  if (dist.get(targetId) === Infinity) {
    return {
      isFeasible: false,
      lastCheckedAt,
      blockedEdgesExcluded: blockedCount,
      message:
        'No usable route found. All surveyed access roads are confirmed submerged or impassable. Please remain in place on high ground and contact emergency services (112 / 1077) for boat rescue.'
    };
  }

  // 5. Reconstruct path
  const nodeMap = new Map(nodes.map((n) => [n._id.toString(), n]));
  const pathNodes = [];
  const pathEdges = [];
  let cursor = targetId;

  while (cursor) {
    pathNodes.unshift(nodeMap.get(cursor));
    if (prevEdge.has(cursor)) pathEdges.unshift(prevEdge.get(cursor));
    cursor = prev.get(cursor);
  }

  let totalMeters = 0;
  let totalSeconds = 0;
  const steps = pathEdges.map((e, i) => {
    totalMeters += e.distanceMeters;
    totalSeconds += e.travelTimeSeconds;
    return {
      step: i + 1,
      roadName: e.roadName,
      distanceMeters: e.distanceMeters,
      elevationMeters: e.elevationMeters,
      isLowGroundWarning: e.elevationMeters < 750
    };
  });

  return {
    isFeasible: true,
    mode,
    disclaimer:
      mode === 'shortest'
        ? 'Shortest path is based on distance and is not guaranteed to be the safest route.'
        : 'Safest route prioritizes elevated roads and excludes confirmed flooded/closed segments.',
    lastCheckedAt,
    blockedEdgesExcluded: blockedCount,
    destination: {
      id: destination._id,
      name: destination.resourceName,
      type: destination.resourceType,
      operationalStatus: destination.operationalStatus,
      lastVerifiedAt: destination.lastVerifiedAt,
      coordinates: destination.location.coordinates
    },
    totalDistanceKm: Number((totalMeters / 1000).toFixed(2)),
    estimatedMinutes: Math.max(2, Math.round(totalSeconds / 60)),
    pathCoordinates: pathNodes.map((n) => [n.latitude, n.longitude]),
    steps
  };
}

module.exports = { calculateEvacuationRoute };
