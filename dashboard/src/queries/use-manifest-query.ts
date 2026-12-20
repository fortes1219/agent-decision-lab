import { useQuery } from '@tanstack/vue-query';
import { dataKeys } from '@/queries/keys';
import { getManifest, type Manifest } from '@/service/api/data';
import type { AppError } from '@/service/error';

/** What the export was built from: the commit, the datasets and their hashes. */
export function useManifestQuery() {
  return useQuery<Manifest, AppError>({
    queryKey: dataKeys.manifest(),
    queryFn: ({ signal }) => getManifest(signal)
  });
}
