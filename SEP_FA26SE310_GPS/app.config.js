module.exports = ({ config }) => {
 const local = [process.env.EXPO_PUBLIC_API_BASE_URL,process.env.EXPO_PUBLIC_TRACKING_BASE_URL].some(v=>v==='local'||v?.startsWith('http://'));
 return {...config,plugins:[...(config.plugins||[]),'./plugins/withCompanion'],android:{...config.android,usesCleartextTraffic:local},ios:{...config.ios,infoPlist:{...config.ios?.infoPlist,...(local?{NSAppTransportSecurity:{NSAllowsArbitraryLoads:true}}:{})}}};
};
