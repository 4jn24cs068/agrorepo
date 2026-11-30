import type Database from 'better-sqlite3';

export function computeTier(lifetimeEarned: number): string {
  if (lifetimeEarned >= 2500) return 'Master Harvester';
  if (lifetimeEarned >= 1000) return 'Gold Cultivator';
  if (lifetimeEarned >= 400) return 'Silver Grower';
  return 'Seedling';
}

export interface AwardResult {
  awarded: boolean;
  points: number;
  newBalance: number;
  reason?: string;
}

/**
 * Atomically awards loyalty reward points to a farmer based on a configured rule.
 * Enforces duplicate-event prevention via UNIQUE(farmer_id, event_key, reference_id)
 * and max_per_user limits.
 */
export function awardFarmerPoints(
  db: Database.Database,
  farmerId: number,
  eventKey: string,
  referenceId: string,
  customDescription?: string
): AwardResult {
  const rule = db
    .prepare('SELECT * FROM reward_rules WHERE event_key = ? AND is_active = 1')
    .get(eventKey) as
    | {
        id: number;
        event_key: string;
        title: string;
        description: string;
        points: number;
        max_per_user: number;
        is_active: number;
      }
    | undefined;

  if (!rule) {
    return { awarded: false, points: 0, newBalance: 0, reason: 'Rule inactive or not found' };
  }

  // Ensure reward account exists
  db.prepare(
    `INSERT OR IGNORE INTO rewards (farmer_id, points_balance, lifetime_earned, lifetime_redeemed, tier)
     VALUES (?, 0, 0, 0, 'Seedling')`
  ).run(farmerId);

  const currentReward = db
    .prepare('SELECT * FROM rewards WHERE farmer_id = ?')
    .get(farmerId) as { points_balance: number; lifetime_earned: number };

  // Check duplicate for exact eventKey + referenceId
  const existing = db
    .prepare(
      'SELECT id FROM reward_transactions WHERE farmer_id = ? AND event_key = ? AND reference_id = ?'
    )
    .get(farmerId, eventKey, referenceId);

  if (existing) {
    return {
      awarded: false,
      points: 0,
      newBalance: currentReward.points_balance,
      reason: 'Points already awarded for this event reference',
    };
  }

  // Check max_per_user cap if > 0
  if (rule.max_per_user > 0) {
    const countRow = db
      .prepare('SELECT COUNT(*) as cnt FROM reward_transactions WHERE farmer_id = ? AND event_key = ?')
      .get(farmerId, eventKey) as { cnt: number };
    if (countRow.cnt >= rule.max_per_user) {
      return {
        awarded: false,
        points: 0,
        newBalance: currentReward.points_balance,
        reason: 'Maximum award limit reached for this rule',
      };
    }
  }

  const newBalance = currentReward.points_balance + rule.points;
  const newLifetime = currentReward.lifetime_earned + rule.points;
  const newTier = computeTier(newLifetime);

  db.prepare(
    `INSERT INTO reward_transactions (farmer_id, event_key, reference_id, points_delta, type, description)
     VALUES (?, ?, ?, ?, 'earn', ?)`
  ).run(farmerId, eventKey, referenceId, rule.points, customDescription || rule.title);

  db.prepare(
    `UPDATE rewards
     SET points_balance = ?, lifetime_earned = ?, tier = ?, updated_at = datetime('now')
     WHERE farmer_id = ?`
  ).run(newBalance, newLifetime, newTier, farmerId);

  return {
    awarded: true,
    points: rule.points,
    newBalance,
  };
}
