'use strict';

// Narrow checks for recurring learner errors. A word match is not a grammar grade.
const BuddyFeedback=(()=>{
  const verbs={
    give:['gave','gives'],go:['went','goes'],eat:['ate','eats'],see:['saw','sees'],
    buy:['bought','buys'],make:['made','makes'],take:['took','takes'],
    ask:['asked','asks'],like:['liked','likes'],need:['needed','needs']
  };
  function languageTip(text) {
    if(/\bi am agree\b/i.test(text)) return 'Say “I agree” instead of “I am agree”.';
    if(/\b(he|she|it) don['’]t\b/i.test(text)) return 'Use “doesn’t” with he, she or it.';
    if(/\ban? advice\b(?=\s*(?:[,.!?]|$|about\b|on\b|for\b|from\b|to\b))/i.test(text)) {
      return '“Advice” is uncountable. Try “some advice” or “a piece of advice”.';
    }
    for(const sentence of text.toLowerCase().split(/[.!?;\n]+/)) {
      // Do not infer tense across sentences, questions with auxiliaries or conditionals.
      const clause=sentence.trim().replace(/\s+/g,' ');
      const match=clause.match(/^(?:(yesterday|last (?:week|month|night|year)),? )?(i|we|they|he|she|it|my friend) (\w+)\b(.*)$/);
      if(!match||!Object.hasOwn(verbs,match[3])) continue;
      const [,time,subject,verb,tail]=match;
      if(/\b(if|since|before|after|when|although|that)\b/.test(tail)) continue;
      const endsInPast=/\b(yesterday|last (week|month|night|year))$/.test(tail);
      if(endsInPast && /\b(i|we|they|he|she|usually|every|always|from|until|who|which)\b/.test(tail)) continue;
      if(time||endsInPast) {
        const second=tail.match(/\band (\w+)\b/)?.[1];
        const more=Object.hasOwn(verbs,second)?' and “'+verbs[second][0]+'” for “'+second+'”':'';
        return 'For a finished action, use “'+verbs[verb][0]+'” for “'+verb+'”'+more+'.';
      }
      if(['he','she','it','my friend'].includes(subject)) {
        return 'In the simple present, try “'+subject+' '+verbs[verb][1]+'”.';
      }
    }
    return '';
  }
  // Match only known forms of a suggested term. Keep the rest of a phrase intact.
  const forms={
    be:'am is are was were been being',do:'does did doing done',make:'makes made making',
    go:'goes went going gone',hang:'hangs hung hanging',take:'takes took taking taken',
    build:'builds built building',get:'gets got gotten getting',look:'looks looked looking',
    ask:'asks asked asking',turn:'turns turned turning',pick:'picks picked picking',
    plant:'plants planted planting',donate:'donates donated donating',
    appear:'appears appeared appearing',disappear:'disappears disappeared disappearing',
    book:'books',friend:'friends',project:'projects',bracelet:'bracelets',school:'schools'
  };
  function practiceTip(text,words) {
    const normalize=s=>s.toLowerCase().replace(/[^a-z]+/g,' ').trim();
    const expanded=text.replace(/\bI['’]m\b/gi,'I am')
      .replace(/\b(you|we|they)['’]re\b/gi,'$1 are')
      .replace(/\b(he|she|it)['’]s\b/gi,'$1 is');
    let line=' '+normalize(expanded)+' ';
    const matched=[];
    for(const word of words) {
      const [head,...rest]=normalize(word).split(' ');
      const variants=Object.hasOwn(forms,head)?forms[head].split(' '):[];
      const match=[head,...variants].map(form=>' '+[form,...rest].join(' ')+' ').find(term=>line.includes(term));
      if(!match) return 'Try adding “'+word+'”.';
      matched.push(match.trim());
      line=line.replace(match,' @ ');
    }
    // Distinguish naming two words from using them. Quoted dialogue still counts.
    const list=/^(?:(?:(?:the|my|our|these|your) )?(?:two )?(?:target )?(?:words|phrases|expressions)(?: are)? )?@ (?:(?:and|or) )?@$/;
    const quoted=expanded.match(/["“‘']([a-z -]+)["”’']\s*(?:,|and|or)\s*["“‘']([a-z -]+)["”’']/i);
    if(list.test(line.trim()) || (quoted && /\b(find|found|list|spell|write|wrote|words|phrases|expressions)\b/i.test(text)
        && matched.every(term=>term===normalize(quoted[1])||term===normalize(quoted[2])))) {
      return 'Use the two expressions in a sentence about this situation.';
    }
    return '';
  }
  return {languageTip,practiceTip};
})();
if(typeof module!=='undefined') module.exports=BuddyFeedback;
