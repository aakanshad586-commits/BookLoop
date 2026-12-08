import { BookOpen, ShieldCheck, ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { Resource } from '../types';
import { AvailabilityBadge, SharingTypeBadge } from './StatusBadge';

interface ResourceCardProps {
  resource: Resource;
  matchPercentage?: number;
  matchExplanation?: string;
  matchedFactors?: string[];
}

export function ResourceCard({
  resource,
  matchPercentage,
  matchExplanation,
  matchedFactors,
}: ResourceCardProps) {
  return (
    <article className="bg-white rounded-2xl border border-slate-200 shadow-sm hover:shadow-md transition-shadow overflow-hidden flex flex-col">
      <div className="relative h-44 bg-slate-100 overflow-hidden">
        <img
          src={resource.image_url}
          alt={resource.title}
          width={600}
          height={260}
          className="w-full h-full object-cover"
          loading="lazy"
          decoding="async"
        />
        <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
          <AvailabilityBadge status={resource.availability} />
        </div>
        {typeof matchPercentage === 'number' && (
          <div className="absolute top-3 right-3 px-2.5 py-1 rounded-full text-xs font-bold bg-[#0F2942] text-teal-300 shadow-sm">
            {matchPercentage}% Match
          </div>
        )}
      </div>

      <div className="p-5 flex-1 flex flex-col">
        <div className="flex items-center justify-between gap-2 mb-2">
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 bg-blue-50 px-2.5 py-0.5 rounded-md">
            <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
            {resource.category}
          </span>
          <span className="text-xs font-medium text-slate-500">
            Sem {resource.semester}
          </span>
        </div>

        <h3 className="text-base font-bold text-slate-900 line-clamp-2 mb-1.5">
          {resource.title}
        </h3>

        <p className="text-sm text-slate-600 line-clamp-2 mb-3">
          {resource.description}
        </p>

        {matchExplanation && (
          <div className="text-xs text-teal-800 bg-teal-50 border border-teal-100 rounded-lg p-2.5 mb-3 space-y-1.5">
            <p>{matchExplanation}</p>
            {matchedFactors && matchedFactors.length > 0 && (
              <div className="flex flex-wrap gap-1">
                {matchedFactors.map((factor) => (
                  <span
                    key={factor}
                    className="px-1.5 py-0.5 rounded bg-white text-teal-900 border border-teal-200 text-[10px] font-semibold capitalize"
                  >
                    {factor}
                  </span>
                ))}
              </div>
            )}
          </div>
        )}

        <div className="flex flex-wrap gap-1.5 mb-4 mt-auto">
          <SharingTypeBadge type={resource.sharing_type} price={resource.rental_price} />
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-700">
            {resource.condition}
          </span>
        </div>

        <div className="text-xs text-slate-500 space-y-1 border-t border-slate-100 pt-3 mb-4">
          <div className="flex items-center justify-between">
            <span>Subject:</span>
            <span className="font-medium text-slate-800 truncate max-w-[180px]">
              {resource.subject}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span>Branch:</span>
            <span className="font-medium text-slate-800 truncate max-w-[180px]">
              {resource.branch}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span>Owner:</span>
            <span className="inline-flex items-center gap-1 font-medium text-slate-800">
              {resource.owner_name ?? 'Campus Student'}
              <span
                className="inline-flex items-center gap-0.5 text-teal-700"
                title="Verified Trust Score"
              >
                <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                {resource.owner_trust_score ?? 50}
              </span>
            </span>
          </div>
        </div>

        <Link
          to={`/resources/${resource.id}`}
          className="inline-flex items-center justify-center gap-2 w-full py-2.5 px-4 rounded-xl bg-[#0F2942] hover:bg-blue-900 text-white text-sm font-semibold transition-colors"
        >
          View Details
          <ArrowRight className="w-4 h-4" aria-hidden="true" />
        </Link>
      </div>
    </article>
  );
}
