export const form = {
  type: 'default',
  components: [
    {
      type: 'actions',
      components: [
        {
          type: 'textfield',
          key: 'name',
        },
      ],
    },
  ],
};

export const errors = [
  {
    instancePath: '/components/0/components/0/type',
    schemaPath: '#/properties/components/items/allOf/1/allOf/29/then/properties/components/items/properties/type/const',
    keyword: 'const',
    params: { allowedValue: 'button' },
    message: 'must be equal to constant',
  },
  {
    instancePath: '/components/0',
    schemaPath: '#/properties/components/items/allOf/1/allOf/29/if',
    keyword: 'if',
    params: { failingKeyword: 'then' },
    message: 'must match "then" schema',
  },
];
