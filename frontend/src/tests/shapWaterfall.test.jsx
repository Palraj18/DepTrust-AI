import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import ShapWaterfall from '@/components/charts/ShapWaterfall';

afterEach(cleanup);

it('distinguishes an unrecorded feature value from the combined SHAP remainder', () => {
  render(<ShapWaterfall explanation={{
    base_value: 0.4,
    model_output: 0.3,
    scale: 'probability',
    contributions: [{ feature: 'feature_a', value: null, contribution: -0.1 }],
  }} />);
  fireEvent.click(screen.getByRole('button', { name: /feature a/ }));
  expect(screen.getByRole('status')).toHaveTextContent('value not recorded');
});
