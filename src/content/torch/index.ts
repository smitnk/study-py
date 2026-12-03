import type { Course } from '../../types';
import s1 from './stage1';
import s2 from './stage2';
import s3 from './stage3';
import s4 from './stage4';
import s5 from './stage5';
import s6 from './stage6';

const course: Course = {
  id: 'torch',
  lang: 'python',
  title: 'PyTorch (offline ideas)',
  tagline: 'Number boxes, slopes, neurons and the training loop. Learn the ideas offline, read real PyTorch.',
  stages: [s1, s2, s3, s4, s5, s6],
};

export default course;
