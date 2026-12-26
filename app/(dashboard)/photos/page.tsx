"use client";
import { PhotoAlbums } from "@/components/events/PhotoAlbums";
import { useWeekends } from "@/components/events/useWeekends";
import { PageLoader } from "@/components/ui/Spinner";

export default function PhotosPage() {
  const data = useWeekends();
  if (!data) return <PageLoader />;
  return (
    <div className="max-w-2xl mx-auto space-y-4 animate-fade-in">
      <div>
        <p className="eyebrow mb-1">Gather</p>
        <h1 className="page-title">Photos</h1>
        <p className="text-sm text-slate-400 mt-0.5">Moments from our Purpose Experience Weekends around the world.</p>
      </div>
      {data.albums.length ? (
        <PhotoAlbums albums={data.albums} photosPage={data.photosPage} />
      ) : (
        <p className="text-sm text-slate-500">Photos are on <a className="text-indigo-600 font-semibold" href={data.photosPage} target="_blank" rel="noopener noreferrer">theleadinglights.org</a>.</p>
      )}
    </div>
  );
}
