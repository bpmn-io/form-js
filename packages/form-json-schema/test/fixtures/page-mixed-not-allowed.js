export const form = {
  type: 'default',
  components: [
    {
      type: 'page',
      components: [],
    },
    {
      type: 'textfield',
      key: 'name',
    },
  ],
};

export const errors = [
  {
    instancePath: '/components/1/type',
    schemaPath: '#/properties/components/allOf/1/then/items/properties/type/enum',
    keyword: 'enum',
    params: { allowedValues: ['page', 'formcontrols'] },
    message: 'must be equal to one of the allowed values',
  },
  {
    instancePath: '/components',
    schemaPath: '#/properties/components/allOf/1/if',
    keyword: 'if',
    params: { failingKeyword: 'then' },
    message: 'must match "then" schema',
  },
];
