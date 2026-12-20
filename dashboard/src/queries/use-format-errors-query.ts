import { useQuery } from '@tanstack/vue-query';
import { dataKeys } from '@/queries/keys';
import { getFormatErrors, type FormatErrorsFile } from '@/service/api/data';
import type { AppError } from '@/service/error';

/** Per run, how many outputs were not JSON or did not match the schema. */
export function useFormatErrorsQuery() {
  return useQuery<FormatErrorsFile, AppError>({
    queryKey: dataKeys.formatErrors(),
    queryFn: ({ signal }) => getFormatErrors(signal)
  });
}
