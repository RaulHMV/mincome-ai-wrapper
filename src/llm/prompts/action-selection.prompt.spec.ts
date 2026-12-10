import type { CategoryDto } from '../../finance/finance.types';
import { buildActionSelectionPrompt } from './action-selection.prompt';

function category(
  id: number,
  name: string,
  appliesTo: CategoryDto['appliesTo'],
): CategoryDto {
  return { id, name, appliesTo, icon: null, isSystem: false, isActive: true };
}

describe('buildActionSelectionPrompt', () => {
  it('lists the categories by type as JSON, with the ones that apply to both in each', () => {
    const prompt = buildActionSelectionPrompt('2026-03-10', [
      category(1, 'Comida', 'expense'),
      category(11, 'Nómina', 'income'),
      category(20, 'Regalos "especiales"', 'both'),
    ]);

    expect(prompt).toContain(
      '- Gasto: {"Comida":1,"Regalos \\"especiales\\"":20}',
    );
    expect(prompt).toContain(
      '- Ingreso: {"Nómina":11,"Regalos \\"especiales\\"":20}',
    );
  });

  it('says nothing about categories when there are none', () => {
    expect(buildActionSelectionPrompt('2026-03-10')).not.toContain(
      'Categorías',
    );
  });
});
