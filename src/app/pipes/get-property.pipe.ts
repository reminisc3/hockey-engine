import { Pipe, PipeTransform } from '@angular/core';

@Pipe({
  name: 'getProperty'
})
export class GetPropertyPipe implements PipeTransform {

  transform(data: any, path: string): any {
    
    if(!data || !path) {
      return '';
    }

    const properties = path.split('.');
    let result = data;

    for(const prop of properties) {
      if(result && result.hasOwnProperty(prop)) {
        result = result[prop];
      }
      else {
        return '';
      }
    }

    return result;

  }

}
