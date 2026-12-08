export const form = {
  type: 'default',
  components: [
    {
      type: 'button',
      label: 'Look up customer',
      action: 'signal',
      signal: {
        name: 'lookupCustomer',
        validate: true,
      },
    },
    {
      type: 'button',
      label: 'Notify',
      action: 'signal',
      signal: {
        name: 'notify',
      },
    },
  ],
};

export const errors = null;
