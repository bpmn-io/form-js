export const form = {
  type: 'default',
  components: [
    {
      type: 'page',
      label: 'Person',
      components: [
        {
          type: 'number',
          key: 'age',
        },
      ],
    },
    {
      type: 'page',
      label: 'Guardian',
      conditional: {
        hide: '=age >= 10',
      },
      verticalAlignment: 'center',
      components: [
        {
          type: 'textfield',
          key: 'guardian',
        },
      ],
    },
  ],
};

export const errors = null;
