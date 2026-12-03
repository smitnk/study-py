import type { Course } from '../../types';
import stage1 from './stage1';
import stage2 from './stage2';
import stage3 from './stage3';
import stage4 from './stage4';
import stage5 from './stage5';

const python: Course = {
  id: 'python',
  lang: 'python',
  title: 'Python',
  tagline: 'Learn Python from zero. One symbol at a time, with circuits you already know.',
  stages: [stage1, stage2, stage3, stage4, stage5],
};
export default python;
