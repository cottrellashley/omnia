import type { Kind } from '../kind.ts';
import { succession } from '../succession.ts';

const district: Kind = (part) => succession(part, false);
export default district;
