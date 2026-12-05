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

it('explains bar direction against the supplied research target', () => {
  render(<ShapWaterfall outputLabel="source-labelled reported-malicious membership model output" explanation={{
    base_value: 0.4,
    model_output: 0.3,
    scale: 'probability',
    contributions: [{ feature: 'feature_a', value: null, contribution: -0.1 }],
  }} />);
  expect(screen.getByText(/Rose indicates positive and teal negative contributions to the source-labelled reported-malicious membership model output/)).toBeInTheDocument();
});
