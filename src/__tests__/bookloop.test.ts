import { describe, expect, it } from 'vitest';
import type { Resource } from '../types';
import { getRecommendedResources, scoreResourceMatch } from '../lib/matching';
import { validateRegistrationInput, validateResourceInput } from '../lib/validation';

describe('BookLoop Validation & Matching Algorithm', () => {
  it('validates registration and resource inputs accurately', () => {
    const regErrors = validateRegistrationInput({
      name: 'A',
      email: 'invalid-email',
      password: '123',
      college: 'NI',
      branch: '',
      semester: 9,
    });
    expect(regErrors.name).toBeDefined();
    expect(regErrors.email).toBeDefined();
    expect(regErrors.password).toBeDefined();

    const resErrors = validateResourceInput({
      title: 'A',
      description: 'Short',
      category: 'Textbooks',
      subject: '',
      branch: 'Computer Science',
      semester: 4,
      condition: 'Good',
      sharing_type: 'Paid rental',
      rental_price: 0,
      availability: 'Available',
      image_url: '',
    });
    expect(resErrors.title).toBeDefined();
    expect(resErrors.rental_price).toBeDefined();
  });

  it('calculates normalized weighted matching scores accurately', () => {
    const sampleResources: Resource[] = [
      {
        id: 'res-dsa',
        owner_id: 'user-arjun',
        owner_name: 'Arjun Mehta',
        owner_trust_score: 75,
        title: 'Data Structures & Algorithms (Cormen CLRS)',
        description: 'Comprehensive algorithms textbook.',
        category: 'Textbooks',
        subject: 'Data Structures',
        branch: 'Computer Science',
        semester: 4,
        condition: 'Like New',
        sharing_type: 'Free lending',
        rental_price: 0,
        availability: 'Available',
        image_url: '/images/resources/textbook-dsa.svg',
        created_at: '2026-01-02T00:00:00Z',
        updated_at: '2026-01-02T00:00:00Z',
      },
      {
        id: 'res-draw',
        owner_id: 'user-rohan',
        owner_name: 'Rohan Kulkarni',
        owner_trust_score: 55,
        title: 'Engineering Drawing Mini-Drafter',
        description: 'Precision metal compass set.',
        category: 'Engineering instruments',
        subject: 'Engineering Graphics',
        branch: 'Mechanical Engineering',
        semester: 2,
        condition: 'Good',
        sharing_type: 'Free lending',
        rental_price: 0,
        availability: 'Available',
        image_url: '/images/resources/drawing-kit.svg',
        created_at: '2026-01-03T00:00:00Z',
        updated_at: '2026-01-03T00:00:00Z',
      },
    ];

    const dsaMatch = scoreResourceMatch(sampleResources[0], {
      query: 'Data Structures',
      subject: 'Data Structures',
      category: 'Textbooks',
      semester: 4,
      branch: 'Computer Science',
    });
    expect(dsaMatch.score).toBe(100);
    expect(dsaMatch.explanation).toContain('subject');

    const recs = getRecommendedResources(sampleResources, {
      branch: 'Computer Science',
      semester: 4,
    });
    expect(recs[0].resource.id).toBe('res-dsa');
    expect(recs[0].score).toBeGreaterThan(recs[1].score);
  });
});
