export const form = {
  type: 'default',
  components: [
    {
      type: 'page',
      components: [
        {
          type: 'page',
          components: [],
        },
      ],
    },
  ],
};

export const errors = [
  {
    instancePath: '/components/0/components/0',
    schemaPath: '#/properties/components/items/allOf/1/allOf/28/properties/components/items/not',
    keyword: 'not',
    params: {},
    message: 'must NOT be valid',
  },
];
