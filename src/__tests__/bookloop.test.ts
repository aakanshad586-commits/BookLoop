import { describe, expect, it } from 'vitest';
import type { Profile, Resource } from '../types';
import { enrichRequests, enrichResources, enrichTransactions } from '../lib/enrich';
import { getRecommendedResources, scoreResourceMatch } from '../lib/matching';
import { validateRegistrationInput, validateResourceInput } from '../lib/validation';

const baseProfiles: Profile[] = [
  {
    id: 'user-arjun',
    name: 'Arjun Mehta',
    email: 'arjun@bookloop.edu',
    college: 'National Institute of Engineering',
    branch: 'Electronics & Communication',
    semester: 6,
    bio: '',
    role: 'student',
    trust_score: 75,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
  },
  {
    id: 'user-priya',
    name: 'Priya Sharma',
    email: 'priya@bookloop.edu',
    college: 'National Institute of Engineering',
    branch: 'Computer Science',
    semester: 4,
    bio: '',
    role: 'student',
    trust_score: 65,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
  },
];

const sampleResources: Resource[] = [
  {
    id: 'res-dsa',
    owner_id: 'user-arjun',
    title: 'Data Structures & Algorithms (Cormen CLRS)',
    description: 'Comprehensive algorithms textbook for 4th semester.',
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
    id: 'res-it',
    owner_id: 'user-arjun',
    title: 'Web Engineering Notes',
    description: 'Clean study notes for 5th semester IT.',
    category: 'Notes and study materials',
    subject: 'Web Engineering',
    branch: 'Information Technology',
    semester: 5,
    condition: 'Good',
    sharing_type: 'Free lending',
    rental_price: 0,
    availability: 'Borrowed',
    image_url: '/images/resources/notes-os.svg',
    created_at: '2026-01-02T00:00:00Z',
    updated_at: '2026-01-02T00:00:00Z',
  },
  {
    id: 'res-draw',
    owner_id: 'user-arjun',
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

describe('BookLoop Validation, Enrichment & Matching Algorithm', () => {
  it('validates registration and resource inputs accurately including bounds', () => {
    const regErrors = validateRegistrationInput({
      name: 'A',
      email: 'invalid-email',
      password: '123',
      college: 'NI',
      branch: '',
      semester: 9,
    });
    expect(Object.keys(regErrors)).toHaveLength(6);

    const validReg = validateRegistrationInput({
      name: 'Meera Iyer',
      email: 'meera@college.edu',
      password: 'Password123',
      college: 'National Institute of Engineering',
      branch: 'Computer Science',
      semester: 1,
    });
    expect(Object.keys(validReg)).toHaveLength(0);

    const invalidPrice = validateResourceInput({
      title: 'Calculator',
      description: 'Casio scientific calculator in good condition.',
      category: 'Calculators',
      subject: 'Mathematics',
      branch: 'Computer Science',
      semester: 4,
      condition: 'Good',
      sharing_type: 'Paid rental',
      rental_price: 15000,
      availability: 'Available',
      image_url: '',
    });
    expect(invalidPrice.rental_price).toBeDefined();
  });

  it('scores exact, partial, adjacent-semester, related-branch, and missing-profile matches properly', () => {
    const perfect = scoreResourceMatch(sampleResources[0], {
      query: 'Data Structures',
      subject: 'Data Structures',
      category: 'Textbooks',
      semester: 4,
      branch: 'Computer Science',
    });
    expect(perfect.score).toBe(100);
    expect(perfect.explanation).toContain('subject');

    // Missing profile fields still produce sensible availability-based explanations
    const noProfile = scoreResourceMatch(sampleResources[0], {});
    expect(noProfile.score).toBe(100);
    expect(noProfile.explanation).toContain('currently available');

    const unavailable = scoreResourceMatch(sampleResources[1], {});
    expect(unavailable.score).toBe(0);
    expect(unavailable.explanation).toContain('unavailable');

    // Adjacent semester (+1) and related branch (CS <-> IT) receive partial weights
    const adjacent = scoreResourceMatch(sampleResources[1], {
      branch: 'Computer Science',
      semester: 4,
    });
    expect(adjacent.breakdown.semesterMatch).toBe(9);
    expect(adjacent.breakdown.branchMatch).toBe(5);

    // Recommendations exclude unavailable/borrowed resources and owner's own resources
    const recs = getRecommendedResources(
      sampleResources,
      { branch: 'Computer Science', semester: 4 },
      baseProfiles[1],
      'user-arjun',
    );
    expect(recs).toHaveLength(0);

    const studentRecs = getRecommendedResources(sampleResources, {
      branch: 'Computer Science',
      semester: 4,
    });
    expect(studentRecs.every((r) => r.resource.availability === 'Available')).toBe(true);
    expect(studentRecs.some((r) => r.resource.id === 'res-it')).toBe(false);
    expect(studentRecs[0].resource.id).toBe('res-dsa');
  });

  it('enriches resources, requests, and transactions consistently', () => {
    const enrichedRes = enrichResources(sampleResources, baseProfiles);
    expect(enrichedRes[0].owner_name).toBe('Arjun Mehta');
    expect(enrichedRes[0].owner_trust_score).toBe(75);

    const enrichedReq = enrichRequests(
      [
        {
          id: 'req-1',
          resource_id: 'res-dsa',
          borrower_id: 'user-priya',
          owner_id: 'user-arjun',
          status: 'Pending',
          message: 'Need for exam',
          requested_due_date: null,
          owner_note: '',
          approved_at: null,
          return_requested_at: null,
          returned_at: null,
          created_at: '2026-01-05T00:00:00Z',
          updated_at: '2026-01-05T00:00:00Z',
        },
      ],
      sampleResources,
      baseProfiles,
    );
    expect(enrichedReq[0].resource_title).toContain('Data Structures');
    expect(enrichedReq[0].borrower_name).toBe('Priya Sharma');
    expect(enrichedReq[0].owner_name).toBe('Arjun Mehta');

    const enrichedTx = enrichTransactions(
      [
        {
          id: 'tx-1',
          request_id: 'req-1',
          resource_id: 'res-dsa',
          borrower_id: 'user-priya',
          owner_id: 'user-arjun',
          sharing_type: 'Free lending',
          rental_price: 0,
          status: 'Active',
          due_date: null,
          started_at: '2026-01-05T00:00:00Z',
          completed_at: null,
          on_time_return: null,
          created_at: '2026-01-05T00:00:00Z',
          updated_at: '2026-01-05T00:00:00Z',
        },
      ],
      sampleResources,
      baseProfiles,
    );
    expect(enrichedTx[0].resource_title).toContain('Data Structures');
    expect(enrichedTx[0].borrower_name).toBe('Priya Sharma');
  });
});
