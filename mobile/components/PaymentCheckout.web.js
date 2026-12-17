const RazorpayCheckout = {
  open: async () => {
    throw new Error('Razorpay checkout is only available in the Android and iOS app.');
  }
};

export default RazorpayCheckout;
