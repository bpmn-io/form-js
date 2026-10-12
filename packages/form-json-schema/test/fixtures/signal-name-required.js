export const form = {
  type: 'default',
  components: [
    {
      type: 'button',
      label: 'No name',
      action: 'signal',
      signal: {
        validate: true,
      },
    },
    {
      type: 'button',
      label: 'Empty name',
      action: 'signal',
      signal: {
        name: '',
      },
    },
    {
      type: 'button',
      label: 'No signal',
      action: 'signal',
    },
  ],
};

export const errors = [
  {
    instancePath: '/components/0/signal',
    schemaPath: '#/properties/components/items/properties/signal/required',
    keyword: 'required',
    params: { missingProperty: 'name' },
    message: "must have required property 'name'",
  },
  {
    instancePath: '/components/1/signal/name',
    schemaPath: '#/properties/components/items/properties/signal/properties/name/minLength',
    keyword: 'minLength',
    params: { limit: 1 },
    message: 'must NOT have fewer than 1 characters',
  },
  {
    instancePath: '/components/2',
    schemaPath: '#/properties/components/items/allOf/0/allOf/4/then/required',
    keyword: 'required',
    params: { missingProperty: 'signal' },
    message: "must have required property 'signal'",
  },
  {
    instancePath: '/components/2',
    schemaPath: '#/properties/components/items/allOf/0/allOf/4/if',
    keyword: 'if',
    params: { failingKeyword: 'then' },
    message: 'must match "then" schema',
  },
];
