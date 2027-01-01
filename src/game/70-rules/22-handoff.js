/* Real economics (realEco(); compute() leaves it out otherwise): where your carrier hands your traffic to a content
   network. Carriers meet the content networks at the big interconnection hubs, not in every town: through transit bought
   elsewhere, content comes from the nearest hub where your carrier meets it, whether or not it also sits in your city.
   Peering with it or hosting its cache is what avoids the trip. The detour is felt apart from your own backhaul (which
   keeps latLoss()): next to nothing from a hub close by, half of HO_MAX at HO_HALF ms round trip (hoLoss()). What a whole
   city feels of it levels off below HO_CITY (hoFelt()), because a page from the other side of the world is slow but still
   loads: with the evening on top, a city that buys enough transit stays above the 90% under which homes leave, even where
   four fifths of the traffic is content (Russia; a third elsewhere).
   At peak hours transit to the big content networks is also a little congested (a carrier's ports to them fill every
   evening), the cheapest carriers most (NET[].eve). */
const HO_CITY=0.08,HO_BIG=0.02;
const hoFelt=x=>HO_CITY*(1-Math.exp(-x/HO_CITY));
let HO_BIGN=null;
// Which networks are big content (by NET_IDS index): the ones whose transit ports fill up in the evening.
const hoBig=()=>HO_BIGN||(HO_BIGN=Uint8Array.from(NET_IDS,n=>NET[n]&&NET[n].type==='cdn'&&(NET[n].share||0)>=HO_BIG?1:0));
