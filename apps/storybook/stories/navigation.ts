const ignore = () => {};
const navigation = {
  back: ignore,
  forward: ignore,
  push: ignore,
  replace: ignore,
  prefetch: ignore,
  refresh: ignore,
};
const params = new URLSearchParams('preview=1');
const route = { space: 'demo', id: 'demo' };
export const usePathname = () => '/preview/demo';
export const useRouter = () => navigation;
export const useParams = () => route;
export const useSearchParams = () => params;
export const notFound = ignore;
export const redirect = ignore;
