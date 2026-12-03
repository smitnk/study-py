import type { Course } from '../../types';
import stage1 from './stage1';
import stage2 from './stage2';
import stage3 from './stage3';
import stage4 from './stage4';
import stage5 from './stage5';

const course: Course = {
  id: 'rust',
  lang: 'rust',
  title: 'Rust',
  tagline: 'From fixed-width registers to safe firmware. Ownership, borrowing and bit masks.',
  stages: [stage1, stage2, stage3, stage4, stage5],
};

export default course;
